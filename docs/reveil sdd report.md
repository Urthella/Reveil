1
KONYA FOOD AND AGRICULTURE UNIVERSITY
Faculty of Engineering and Architecture
Department of Computer Engineering SOFTWARE DESIGN DESCRIPTION
Reveil
AI-Powered Adaptive Habit Transformation Mobile Application
Authors / Design Team: Halil Utku DEMİRTAŞ (222010020054)
Furkan Can KARAFİL (222010020013)
Supervisor: Prof. Dr. Meltem Huri BATURAY KHAN
Date: January 2026 Version: 1.0
2
FRONTSPIECE
Issuing Organization: Konya Food and Agriculture University Faculty of Engineering and Architecture Department of Computer Engineering
Change History
Version
Date
Description
Author
1.0
Jan 2026
Initial SDD release based on project proposal
Project Team
3
Table of Contents
1. INTRODUCTION .............................................................................................................................................. 2
1.1 Purpose ............................................................................................................................................................ 3
1.2 Scope ............................................................................................................................................................... 3
1.3 Context ............................................................................................................................................................ 3
2. IDENTIFIED STAKEHOLDERS AND DESIGN CONCERNS ...................................................... 4
2.1 Stakeholders .................................................................................................................................................. 4
2.2 Design Concerns .......................................................................................................................................... 4
3. DESIGN VIEWPOINTS .................................................................................................................................. 5
3.1 Context Viewpoint ...................................................................................................................................... 5
3.2 Composition Viewpoint (System Decomposition) .......................................................................... 5
3.2.1 Subsystem Responsibilities ............................................................................................................. 5
3.3 Logical Viewpoint (Class Design)......................................................................................................... 6
Core Classes .................................................................................................................................................... 6
3.4 Information Viewpoint (Data Design) ................................................................................................. 7
Primary Entities .............................................................................................................................................. 7
3.5 Process Viewpoint (Dynamic Behavior) ............................................................................................. 7
Habit Tracking Flow ..................................................................................................................................... 8
4. ALGORITHM DESCRIPTIONS .................................................................................................................. 8
4.1 Habit Consistency Calculation ................................................................................................................ 8
4.2 AI Feedback Generation Logic ............................................................................................................... 8
5. QUALITY ASSURANCE AND TEST PLAN ........................................................................................ 8
5.1 Testing Strategy ........................................................................................................................................... 9
5.2 Sample Unit Tests ....................................................................................................................................... 9
6. PROJECT MANAGEMENT AND DEPLOYMENT ........................................................................... 9
6.1 Development Environment ...................................................................................................................... 9
6.2 Deployment Architecture .......................................................................................................................... 9
7. TRACEABILITY MATRIX ........................................................................................................................... 9
8. CONCLUSION ................................................................................................................................................. 10
9. REFERENCES .................................................................................................................................................. 10
APPENDIX A – Core Data Entities ................................................................................................................ 10
APPENDIX B – REST API Specifications .................................................................................................. 10
4
1. INTRODUCTION
1.1 Purpose
The purpose of this Software Design Description (SDD) is to define the architectural and detailed design of the Reveil – AI-Powered Adaptive Habit Transformation Mobile Application.
This document translates the functional and non-functional requirements specified in the Software Requirements Specification (SRS) into concrete architectural structures, component responsibilities, data designs, and interaction mechanisms. It serves as the primary technical reference for implementation, testing, and future maintenance.
The intended audience includes the development team, academic supervisors, and technical reviewers.
1.2 Scope
Reveil is a mobile-first habit formation and addiction recovery application that combines behavioral science principles with adaptive artificial intelligence.
Core system capabilities include:
1.
User authentication and profile management
2.
Habit creation, tracking, and progression analysis
3.
AI-driven personalized feedback and recommendations
4.
Progress visualization and motivational reporting
5.
Secure data storage and privacy-preserving AI interaction
The system consists of:
•
A React Native mobile application
•
A backend REST API
•
A relational database
•
An AI feedback engine leveraging Large Language Models
5
1.3 Context
Habit formation and addiction recovery are highly individualized processes. Static rule-based applications fail to adapt to user behavior over time. Reveil addresses this gap by integrating AI-generated adaptive feedback grounded in user activity data.
The system operates within the following environment:
•
Users: Individuals seeking habit improvement or addiction recovery
•
External Services: Authentication services, AI model APIs
•
Platforms: iOS and Android mobile environments
2. IDENTIFIED STAKEHOLDERS AND DESIGN CONCERNS
2.1 Stakeholders
•
End Users: Individuals tracking habits and receiving AI feedback
•
Development Team: Responsible for implementation and maintenance
•
Academic Supervisor: Evaluates correctness, architecture, and methodology
2.2 Design Concerns
1.
Personalization vs. Privacy: AI personalization must not expose sensitive user data
2.
Modularity: AI logic must be decoupled from core business logic
3.
Scalability: The system must support increasing user counts
4.
Explainability: AI-generated feedback must remain understandable and actionable
5.
Reliability: Habit tracking data must not be lost or corrupted
6
3. DESIGN VIEWPOINTS
3.1 Context Viewpoint
Reveil acts as the central system coordinating user interaction, data persistence, and AI-driven feedback.
Inputs:
•
User habit logs
•
User preferences and goals
Outputs:
•
Progress reports
•
AI-generated motivational feedback
•
Habit performance analytics
External Entities:
•
Authentication Service
•
AI Model Provider
System Context Description
Entity
Type
Interaction with Reveil
Data Exchanged
End User
External Actor
Uses mobile application to track habits and view feedback
Habit logs, preferences, progress data
Reveil System
Central System
Coordinates all operations
Internal processing
Authentication Service
External System
Verifies user identity
Credentials, authentication tokens
AI Model API
External System
Generates personalized feedback
Prompt context, generated feedback text
Database
Internal Component
Stores persistent data
User data, habits, progress entries
7
3.2 Composition Viewpoint (System Decomposition)
The system is decomposed into the following subsystems:
1.
Mobile Client Module
2.
Authentication Module
3.
Habit Management Module
4.
Progress Tracking Module
5.
AI Feedback Engine
6.
Notification Module
7.
Data Persistence Layer
Subsystem Decomposition
Subsystem
Type
Responsibility
Mobile Client
Presentation Layer
User interface rendering and user interaction
Backend API
Application Layer
Business logic execution and coordination
Authentication Module
Service
User authentication and authorization
Habit Management Module
Service
Habit CRUD operations
Progress Tracking Module
Service
Tracking daily habit completion
AI Feedback Engine
Service
Generating adaptive AI-based feedback
Notification Module
Service
Sending reminders and motivational messages
Data Persistence Layer
Data Layer
Secure data storage and retrieval
3.2.1 Subsystem Responsibilities
Mobile Client
•
User interface rendering
•
Input validation
•
API communication
Authentication Module
•
User login and registration
•
Token validation
8
Habit Management Module
•
CRUD operations for habits
•
Habit metadata management
Progress Tracking Module
•
Daily habit completion logs
•
Streak and consistency calculation
AI Feedback Engine
•
Contextual prompt generation
•
AI response processing and filtering
Notification Module
•
Reminder scheduling
•
Push notification delivery
Data Persistence Layer
•
Secure storage of user data
•
Referential integrity enforcement
Subsystem
Responsibility
Mobile Client
UI rendering, user interaction
Backend API
Business logic and coordination
Auth Module
Secure authentication
Data Module
Habit & progress persistence
AI Feedback Engine
Personalized feedback generation
3.3 Logical Viewpoint (Class Design)
Core Classes
User
•
id (Firebase UID)
•
email
•
displayName
•
locale
•
quietHoursStart / quietHoursEnd
•
digestEnabled
Habit
9
•
id
•
title
•
description
•
frequency (daily | weekly)
•
category (health | productivity | mindfulness | social | recovery | general)
•
weeklyTarget (1..7)
•
timeOfDay (morning | afternoon | evening | anytime)
•
active, pausedUntil, sortIndex
HabitLog
•
id
•
date (YYYY-MM-DD)
•
completed
•
frozen (protects streaks on sick days)
•
moodScore (1..10, nullable)
•
notes (nullable)
FeedbackLog
•
id
•
feedbackText
•
source ('openai' | 'rule')
•
consistencyScore
•
streak
•
rating (-1 | 0 | 1)
•
generatedAt
Subsystem Interaction Matrix
From \ To
Backend API
AI Engine
Database
Mobile Client
Sends requests
–
–
Backend API
–
Sends context
Reads/Writes
AI Feedback Engine
Returns feedback
–
Reads summary data
3.4 Information Viewpoint (Data Design)
Primary Entities
Entity
Description
User
Stores Firebase-issued identity and user preferences (locale, quiet hours, digest opt-in)
Habit
Defines tracked habits with category, frequency, weekly target, and pause/freeze state
HabitLog
Daily habit execution logs (one row per habit per day, with mood + notes)
FeedbackLog
Stores AI-generated motivational responses with provenance (source = 'openai' | 'rule')
Reminder
Per-habit reminder times with weekday mask and quiet-hour suppression
All data is stored in a relational database with foreign key constraints to preserve consistency. SQLite is the default driver for portability; Postgres is enabled by setting DATABASE_URL.
USER (id PK — Firebase UID)
|
| 1..*
|
10
HABIT (id PK, userId FK)
|
| 1..*
|
HABIT_LOG (id PK, habitId FK, UNIQUE(habitId, date))
3.5 Process Viewpoint (Dynamic Behavior)
Habit Tracking Flow
1.
User marks habit as completed
2.
ProgressEntry is stored
3.
Progress metrics are recalculated
4.
AI feedback is generated if threshold conditions are met
5.
Feedback is delivered to the user
User → Mobile App → Backend API → Database
|
AI Feedback Engine
|
LLM API
4. ALGORITHM DESCRIPTIONS
4.1 Habit Consistency Calculation
Consistency is computed using a rolling window approach:
ConsistencyScore = (CompletedDays / TotalDays) * 100
11
4.2 AI Feedback Generation Logic
FUNCTION GenerateFeedback(userData, habitStats): context ← BuildPrompt(userData, habitStats) response ← CallAIModel(context) filteredResponse ← SafetyFilter(response) RETURN filteredResponse END FUNCTION
5. QUALITY ASSURANCE AND TEST PLAN
5.1 Testing Strategy
A layered testing strategy is applied:
•
Unit Testing
•
Integration Testing
•
User Acceptance Testing
5.2 Sample Unit Tests
Test ID
Component
Expected Result
UT-01
Habit CRUD
Correct DB update
UT-02
Progress Calc
Accurate score
UT-03
AI Feedback
Non-empty response
6. PROJECT MANAGEMENT AND DEPLOYMENT
6.1 Development Environment
•
Mobile client: React Native via Expo SDK 54, TypeScript, EAS Build for APK/AAB output
•
Backend API: Node.js + NestJS (TypeScript), Swagger/OpenAPI at /api/docs, Helmet + CORS, @nestjs/throttler for per-route rate limits
•
AI feedback engine: Python 3.11 + FastAPI, OpenAI Chat Completions with a deterministic rule-based fallback and a post-generation safety_filter()
•
Database: TypeORM with two interchangeable drivers — SQLite (default, used in CI and local dev for zero-config portability) and PostgreSQL (production, enabled by DATABASE_URL). The same migrations run on both engines.
•
Auth: Firebase Authentication (email/password + Google + Apple); the backend verifies ID tokens via Firebase Admin SDK
•
Observability: Sentry (opt-in via SENTRY_DSN), an audit-log table for 5xx-class errors, GET /api/admin/errors for the operator dashboard
•
Notifications: Expo Push tokens stored per user; quiet-hours-aware reminder scheduler runs as a cron tick inside the API process
•
Version Control: Git (https://github.com/utkudem/Reveil)
•
CI: GitHub Actions runs unit + e2e against SQLite, then a separate postgres-e2e job verifies migration idempotency on Postgres
12
6.2 Deployment Architecture
•
Mobile app distributed via app stores
•
Backend deployed on cloud infrastructure
•
AI requests handled via secure API gateway
7. TRACEABILITY MATRIX
SRS Requirement
Design Component
Implementing Code
REQ-1 Register users
Mobile Auth flow + Users module
mobile/src/screens/LoginScreen.tsx + backend/src/users/users.controller.ts (POST /api/users/sync)
REQ-2 Authenticate securely
Authentication Module
backend/src/auth/auth.guard.ts + backend/src/auth/firebase-admin.service.ts (Firebase ID token verification)
REQ-3 Define habits
Habit Management Module
backend/src/habits/* (HabitsController, HabitsService) + mobile/src/screens/CreateHabitScreen.tsx
REQ-4 Record daily progress
Progress Tracking Module
backend/src/tracking/* (TrackingController, HabitLog entity) + mobile/src/screens/HabitDetailScreen.tsx
REQ-5 Analyse consistency
Dashboard + common/stats.util
backend/src/dashboard/dashboard.service.ts + backend/src/common/stats.util.ts
REQ-6 AI-generated motivational feedback
AI Feedback Engine + Backend Feedback Module
ai_engine/main.py + ai_engine/feedback.py (build_prompt, rule_based_feedback, safety_filter) + backend/src/feedback/*
REQ-7 Progress charts
Mobile chart components
mobile/src/components/{WeeklyChart,Heatmap,Sparkline,ProgressRing,CategoryBreakdown}.tsx
REQ-8 Weekly summary
Digest Module + Notifications
backend/src/digest/digest.scheduler.ts + backend/src/digest/digest.service.ts
NFR-5.1 Performance (<2s)
Throttling + caching
@nestjs/throttler limits; 8-second hard timeout on AI engine calls with rule-based fallback
NFR-5.2 Safety
AI safety pipeline
ai_engine/feedback.py:safety_filter() rejects harmful content and substitutes a fixed safe message
NFR-5.3 Security (TLS, tokens)
Helmet, CORS, Bearer auth
backend/src/main.ts (helmet) + Firebase ID-token Bearer flow + Postgres TLS in production
NFR-5.4 Maintainability
Modular NestJS architecture
Each feature is its own NestJS module (habits, tracking, feedback, dashboard, notifications, audit, users)
NFR-5.5 One account per user
Unique constraint
backend/src/users/user.entity.ts (email unique) + Firebase UID as primary key
8. CONCLUSION
This Software Design Description provides a complete and structured blueprint for the Reveil application. By applying modular architectural principles, the system ensures maintainability, scalability, and effective AI-driven personalization.
9. REFERENCES
•
IEEE Std 1016-2009 — Software Design Descriptions
•
React Native Documentation — https://reactnative.dev/
•
Expo SDK Documentation — https://docs.expo.dev/
•
NestJS Documentation — https://docs.nestjs.com/
•
TypeORM Documentation — https://typeorm.io/
•
FastAPI Documentation — https://fastapi.tiangolo.com/
•
OpenAI API Reference — https://platform.openai.com/docs
•
Firebase Authentication Documentation — https://firebase.google.com/docs/auth
•
PostgreSQL Documentation — https://www.postgresql.org/docs/
•
Expo Push Notifications — https://docs.expo.dev/push-notifications/overview/
APPENDIX A – Core Data Entities
A.1 User Entity
Field Name
Data Type
Nullable
Description
id
String (Firebase UID)
No
Primary key; Firebase Authentication issues this UID — no credentials are stored locally
email
String
No
User email address (unique)
13
displayName
String
Yes
Friendly name shown in the UI
photoUrl
String
Yes
Profile picture URL (from Firebase / Google / Apple)
locale
String
No
'en' or 'tr' — drives in-app strings and AI prompt language
quietHoursStart / quietHoursEnd
String (HH:mm)
Yes
Reminder suppression window
digestEnabled
Boolean
No
Whether the Sunday weekly digest push + email is delivered
created_at / updated_at
Timestamp
No
Audit timestamps
Relationships:
•
One-to-Many with Habit
•
One-to-Many with FeedbackLog
A.2 Habit Entity
Field Name
Data Type
Nullable
Description
id
UUID
No
Unique habit identifier
userId
String (FK → User.id)
No
Owner of the habit (Firebase UID)
title
String
No
Habit name
description
String
Yes
Long-form rationale shown on the detail screen
frequency
String
No
'daily' or 'weekly' cadence
category
String
No
'health' | 'productivity' | 'mindfulness' | 'social' | 'recovery' | 'general'
weeklyTarget
Integer (1..7)
No
Target days per week; consistency hits 100% at weeklyTarget/7
timeOfDay
String
Yes
'morning' | 'afternoon' | 'evening' | 'anytime'
active
Boolean
No
False for soft-deleted/archived habits
pausedUntil
String (YYYY-MM-DD)
Yes
Auto-pause window; the habits service auto-resumes once today is past this date
sortIndex
Integer
No
User-defined order (lower = higher in list)
created_at / updated_at
Timestamp
No
Audit timestamps
A.3 HabitLog Entity (formerly ProgressEntry — renamed during implementation to match the streak-and-freeze domain language)
Field Name
Data Type
Nullable
Description
id
UUID
No
Habit-log row ID
habitId
UUID (FK)
No
Related habit (CASCADE on delete)
userId
String (FK → User.id)
No
Denormalised owner for fast per-user queries
date
String (YYYY-MM-DD)
No
Tracking date — UNIQUE per (habitId, date) so logging is idempotent
completed
Boolean
No
Completion status
frozen
Boolean
No
True for "freeze days" (e.g. sick day) — streak math walks past these without breaking
moodScore
Integer (1..10)
Yes
Optional self-reported mood at logging time; consumed by the Mood × Consistency correlation insight
notes
String
Yes
Optional free-text note attached to the day
created_at
Timestamp
No
Server timestamp
A.4 FeedbackLog Entity
Field Name
Data Type
Nullable
Description
id
UUID
No
Feedback identifier
userId
String (FK → User.id)
No
Target user
habitId
UUID (FK)
Yes
Related habit (SET NULL on delete so feedback survives)
feedbackText
Text
No
AI-generated motivational message (post safety filter)
source
String
No
Provenance: 'openai' when the LLM responded successfully, 'rule' when the deterministic fallback was used
consistencyScore
Integer
No
Consistency % captured at generation time (auditability)
streak
Integer
No
Streak length (in days) captured at generation time
rating
Integer (-1 | 0 | 1)
No
Thumbs-down / unrated / thumbs-up — used to train the prompt over time
generatedAt
Timestamp
No
Generation time
14
A.5 Derived Data
•
ConsistencyScore: Calculated dynamically, not persisted
•
StreakCount: Derived from consecutive ProgressEntry records
APPENDIX B – REST API Specifications (YAPI)
B.1 Authentication — Firebase ID Token
Authentication is delegated to Firebase Authentication (email/password + Google + Apple). The mobile client signs in directly against Firebase, retrieves an ID token, and attaches it to every backend request as a Bearer token. The backend does not own credential storage and exposes no /auth/login endpoint.
Client header: Authorization: Bearer <firebase_id_token>
On the first authenticated request the client calls POST /api/users/sync to mirror the Firebase user into the local users table (id = Firebase UID).
Endpoint: POST /api/users/sync
Request: (empty body — identity is read from the verified token)
Response (200 OK):
{ "id": "firebase_uid", "email": "user@example.com", "displayName": "Reveil Demo" }
Failure Codes:
•
401 Unauthorized — missing or invalid token (rejected by AuthGuard before reaching the controller)
•
400 Bad Request — malformed sync payload
B.2 Create Habit
Endpoint: POST /api/habits
15
Headers: Authorization: Bearer <firebase_id_token>
Request Body:
{
  "title": "Daily Reading",
  "description": "Read at least 10 pages of any book.",
  "frequency": "daily",
  "category": "mindfulness",
  "weeklyTarget": 5,
  "timeOfDay": "evening"
}
Response (201 Created):
{ "id": "uuid", "title": "Daily Reading", "createdAt": "2026-01-10T12:00:00Z" }
B.3 Log Habit Progress
Endpoint: POST /api/tracking/log
Headers: Authorization: Bearer <firebase_id_token>
Request Body:
{ "habitId": "uuid", "date": "2026-01-10", "completed": true, "moodScore": 7, "notes": "Felt focused today." }
Response (201 Created): the persisted HabitLog row (idempotent upsert keyed on habitId + date).
Related: DELETE /api/tracking/log/:id removes a past entry · GET /api/tracking/history/:habitId returns the per-habit log history.
B.4 Generate AI Feedback
Endpoint: POST /api/ai/feedback
Request Body:
{ "habitId": "uuid"
16
}
Response:
{ "feedbackText": "You're building strong consistency. Keep going." }
B.5 Get User Dashboard
Endpoint: GET /api/dashboard
Response:
{ "habits": [...], "consistencyScore": 82, "currentStreak": 6 }