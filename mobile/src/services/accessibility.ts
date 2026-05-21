import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** True if the user has Reduce Motion enabled in their OS settings.
 * Components should disable or shorten non-essential animations when this
 * is true: the Skeleton pulse, button press scale, toast slides, and
 * decorative spring animations should all check this hook.
 *
 * Functional motion (breathing-exercise circle, progress bar fills) stays
 * — without those the feature breaks. The rule: if removing the motion
 * still conveys the same information, gate it on this hook. */
export function useReducedMotion(): boolean {
    const [reduced, setReduced] = useState(false);

    useEffect(() => {
        let mounted = true;
        AccessibilityInfo.isReduceMotionEnabled?.()
            .then((v) => { if (mounted) setReduced(!!v); })
            .catch(() => undefined);
        const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => {
            if (mounted) setReduced(!!v);
        });
        return () => { mounted = false; sub?.remove?.(); };
    }, []);

    return reduced;
}
