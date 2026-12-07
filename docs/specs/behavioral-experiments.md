# Spec: Behavioural experiments ("Deneyler" tab)

Status: agreed in a design session, not yet built. Branch `feat/behavioral-experiments`, stacked on `fix/crisis-safety` (needs its Crisis screen). Its PR targets `fix/crisis-safety` and is retargeted to `main` once PR #2 merges.

## Why

Many people know *why* they avoid something but still can't change it. A behavioural experiment tests a belief in real life instead of arguing with it:

1. write the belief and how strongly you hold it,
2. predict what will happen,
3. do one small test,
4. write what actually happened,
5. re-rate the belief.

This is a simplified version of the behavioural-experiment record used in CBT. Reveil offers it for free, for people who can't pay for a psychologist.

It is **not therapy** and does not claim to be. It points to free public services instead.

## Scope

In:
- a fifth tab, **Experiments / Deneyler**, inside the existing app;
- a one-time intro with an 18+ self-declaration;
- create, edit, close, delete and re-test experiments;
- an on-device crisis check;
- experiments included in the JSON export;
- experiments deleted by Delete account;
- EN + TR strings through the existing `i18n.ts`.

Out (deliberately):
- any LLM or AI call;
- streaks, XP, badges, levels or scores of any kind;
- server storage or sync;
- reminders or notifications;
- a separate "belief" entity, charts or statistics;
- remembering the mock-mode sign-in across restarts;
- the CSV export.

First user: the developer, for 2–3 weeks, on a preview APK (`eas.json` → `preview`). No store release from this spec.

## User flow

### 1. Intro (once per account)

Shown the first time the tab opens. It contains:
- **The framing:** "This is not therapy. It is a way to test your own thoughts with small, safe experiments."
- **The free route:** free psychologist appointments at a Healthy Life Center (Sağlıklı Hayat Merkezi), bookable on MHRS (mhrs.gov.tr or 182).
- **A link to the Crisis screen.**
- **Two buttons:**
  - "I am 18 or older": stored; the list opens.
  - "I am under 18": nothing is stored. A blocked view suggests talking to the school counsellor (rehber öğretmen) and links to the Crisis screen. The intro shows again next time, so a mis-tap never locks anyone out.

### 2. New experiment (before)

| Field | Input | Required |
|---|---|---|
| Belief | multiline text | yes |
| How much I believe it | 0–100 in steps of 10 (chips) | yes |
| Prediction: what will visibly happen | multiline text | yes |
| Plan: what, when, where | multiline text | yes |

Example: "If I speak up in the meeting, people will think I'm stupid", 80%. Prediction: "Someone will laugh or ignore what I said." Plan: "Thursday stand-up, ask one question."

The saved experiment is **open**. While it stays open, all four fields can be edited.

### 3. Close (after)

| Field | Input | Required |
|---|---|---|
| What actually happened | multiline text | yes |
| What I learned | multiline text | no |
| How much I believe it now | 0–100 in steps of 10 | yes |

Once saved, the experiment is **closed** and read-only. It can still be deleted or re-tested.

### 4. List

- Open experiments come first, newest first. Each shows the belief and "Open · 80%".
- Closed experiments come next, newest closed first. Each shows the belief and "80% → 55%".
- When there are no experiments, the empty state explains the idea in one sentence and offers a "New experiment" button.
- Tapping an experiment depends on its state:
  - **Open:** edit or close it.
  - **Closed:** read it, then use "Test again" or "Delete".
- **Delete:** a confirmation dialog first. The deletion is permanent, because the data lives only on the phone.
- **Test again:** starts a new experiment with the belief text copied in, and the starting % set to the last "believe it now" value.

## Safety

- **On-device crisis check:**
  - When an experiment is saved (new, edit or close), its text fields are checked against the same crisis stems the backend uses (`backend/src/feedback/feedback.service.ts`, `isCrisisText`). The stems are copied into a mobile module; the copies must be kept in sync.
  - A match **does not block** the save. After saving, an Alert says that thoughts like this are better talked through with someone than tested alone. It has two buttons: "Support lines" (opens the Crisis screen) and "OK".
- **No AI:** nothing from this flow is sent to the backend, the AI engine or any provider.

## Data

Stored only on the device, in AsyncStorage, per account:

| Key | Value |
|---|---|
| `reveil:experiments:<uid>` | JSON array of `Experiment` |
| `reveil:experiments-adult:<uid>` | `'true'` after the 18+ declaration |

`<uid>` is the signed-in user's uid. In mock mode, that is the e-mail typed at sign-in, so typing the same e-mail again shows the same experiments.

```ts
interface Experiment {
    id: string;
    belief: string;
    beliefBefore: number;   // 0–100, step 10
    prediction: string;
    plan: string;
    createdAt: string;      // ISO 8601
    outcome?: string;       // set together with beliefAfter and closedAt when closed
    learned?: string;
    beliefAfter?: number;
    closedAt?: string;
}
```

How the data behaves:
- **Sign out:** experiments stay. Another account on the same phone does not see them.
- **Delete account:**
  - Removes both keys for that uid, together with the existing local cleanup.
  - Runs even if the server call fails, as the existing local cleanup already does.
- **Profile → Export → JSON:**
  - The file becomes `{ ...serverExport, experiments }`.
  - If the server export fails (for example, the laptop is off), the file is still produced with `{ experiments }` only, and the user is told the server data was not included.

## Screens and code

Each screen follows the house components (`Card`, `PrimaryButton`, `Chip`, `EmptyState`) and theme tokens.

| Piece | Where |
|---|---|
| Storage | `mobile/src/services/experiments.ts`: list, save (insert or update), delete, clear for a uid; age flag get/set |
| Crisis stems | `mobile/src/services/crisis.ts`: `isCrisisText`, copied from the backend |
| Tab | `ExperimentsTab` → `ExperimentsScreen`: intro, under-18 view or list. The tab icon is an emoji, following the existing tab bar convention (🧪) |
| Form | stack route `ExperimentEdit`, params `{ id?: string; retestOf?: string }`: new, edit, close, read-only view and re-test |
| Profile | `onDelete` clears experiments; `onExport` merges them in |
| Privacy | the EN/TR "What Reveil collects" section says experiments stay on the phone, never reach the server or any AI, are included in an Android phone's Google backup, and are removed from the phone by Delete account (iOS AsyncStorage is excluded from iCloud backup by default) |

## Acceptance tests (Jest, written first)

1. **Storage:**
   - save then list returns the experiment;
   - saving the same id updates it;
   - delete removes it;
   - clear removes all experiments for that uid only;
   - a second uid sees an empty list.
2. **Crisis:** the backend's TR/EN cases match (CAPS, no-Turkish-keyboard spelling, `İ`); an ordinary belief does not.
3. **Experiments tab:**
   - **First open:** shows the intro.
   - **"18 or older":** shows the empty list, and the flag is stored.
   - **"Under 18":** shows the blocked view, and nothing is stored.
   - **List:** open experiments come before closed ones; a closed one shows "80% → 55%".
4. **Form:**
   - cannot save until the required fields are filled;
   - closing sets `outcome`, `beliefAfter` and `closedAt`;
   - "Test again" pre-fills the belief and the starting %;
   - a crisis-matching save still saves and shows the support Alert.
5. **Profile** (tested at `experiments.clear` and `experiments.withExport`, because `ProfileScreen` has no test harness; the two-line wiring in `ProfileScreen` is covered by typecheck only):
   - delete account clears that uid's experiments;
   - export includes `experiments`;
   - export still produces a file when the server call fails.

## Defaults picked without a separate question

Change them in review if needed:
- **Inputs:** "What I learned" is optional. Percentages use 10-step chips rather than a slider (no new dependency).
- **Crisis prompt:** an Alert rather than an inline card (less code, same two choices).
- **Under 18:** the answer is not stored, so a wrong tap can be undone.
- **Furkan:** agreement on adding the tab is the developer's to get. The code can be built on the branch either way.
