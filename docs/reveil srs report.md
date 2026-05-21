Software Requirements Specification (SRS)
For
Reveil – AI-Powered Adaptive Habit Transformation Mobile
Application
Version: 1.0
Prepared by: Halil Utku DEMİRTAŞ – 222010020054
Furkan Can KARAFİL – 222010020013
Organization: Konya Food and Agriculture University, Faculty of
Engineering and Architecture
Course: COMP4901 – Graduation Project
Advisor: Prof. Dr. Meltem Huri BATURAY KHAN
Date: 13 January 2026
Software Requirements Specification for Reveil Page 1
Table of Contents
Software Requirements Specification (SRS) ...................................................................................................................................... 0
Revision History ........................................................................................................................................................................................................ 2
1.
Introduction .......................................................................................................................................................................................................... 2
1.1
Purpose .......................................................................................................................................................................................................... 2
1.2
Document Conventions................................................................................................................................................................................... 2
1.3
Intended Audience and Reading Suggestions ................................................................................................................................................. 2
1.4
Product Scope ................................................................................................................................................................................................ 2
1.5
References ...................................................................................................................................................................................................... 2
2.
Overall Description ............................................................................................................................................................................................... 2
2.1
Product Perspective ....................................................................................................................................................................................... 2
2.2
Product Functions .......................................................................................................................................................................................... 3
2.3
User Classes and Characteristics ................................................................................................................................................................... 3
2.4
Operating Environment .................................................................................................................................................................................. 3
2.5
Design and Implementation Constraints ........................................................................................................................................................ 3
2.6
User Documentation....................................................................................................................................................................................... 3
2.7
Assumptions and Dependencies...................................................................................................................................................................... 3
3.
External Interface Requirements ......................................................................................................................................................................... 3
3.1
User Interfaces ............................................................................................................................................................................................... 3
3.2
Hardware Interfaces ...................................................................................................................................................................................... 3
3.3
Software Interfaces ......................................................................................................................................................................................... 3
3.4
Communications Interfaces ............................................................................................................................................................................ 4
4.
System Features .................................................................................................................................................................................................... 4
4.1
User Authentication ........................................................................................................................................................................................ 4
4.2
Habit and Addiction Tracking ........................................................................................................................................................................ 4
4.3
Adaptive Feedback Generation ...................................................................................................................................................................... 4
4.4
Progress Visualization.................................................................................................................................................................................... 4
5.
Other Nonfunctional Requirements ..................................................................................................................................................................... 4
5.1
Performance Requirements ............................................................................................................................................................................ 4
5.2
Safety Requirements ....................................................................................................................................................................................... 4
5.3
Security Requirements .................................................................................................................................................................................... 5
5.4
Software Quality Attributes ............................................................................................................................................................................ 5
5.5
Business Rules ................................................................................................................................................................................................ 5
6.
Other Requirements .............................................................................................................................................................................................. 5
Appendix A: Glossary ............................................................................................................................................................................................... 5
Appendix B: Analysis Models ................................................................................................................................................................................... 5
B.1
Use Case Analysis (Textual) .......................................................................................................................................................................... 5
B.2
High-Level Data Flow Description ................................................................................................................................................................ c
Appendix C: To Be Determined List......................................................................................................................................................................... c
Software Requirements Specification for Reveil Page 2
Revision History
Name Date Reason for Change Version Initial Draft Jan 2026 First release 1.0
1. Introduction
1.1 Purpose
This document specifies the software requirements for Reveil, a mobile-only AI-powered adaptive habit formation and addiction recovery application. The SRS defines functional and
non-functional requirements to guide design, implementation, and validation activities throughout the software development lifecycle.
1.2 Document Conventions
This document follows the IEEE Software Requirements Specification standard. Requirements are uniquely identified and stated using the term shall to indicate mandatory compliance.
1.3 Intended Audience and Reading Suggestions
This document is intended for: - Software developers - System designers - Project supervisors - Testers and evaluators
Readers should begin with Section 1 for context, continue with Section 2 for system overview, and refer to Sections 3–5 for detailed requirements.
1.4 Product Scope
Reveil is a mobile application designed to support users in building sustainable habits and managing addictive behaviors through adaptive guidance. The system utilizes rule-based logic combined with OpenAI API-driven content generation and basic behavioral analytics to personalize feedback and recommendations.
1.5 References
•
IEEE Std 830 / IEEE SRS Guidelines
•
OpenAI API Documentation
•
React Native Documentation
•
Node.js Documentation
•
Firebase Documentation
2. Overall Description
2.1 Product Perspective
Reveil is a standalone mobile application. It communicates with a backend service and an AI microservice but does not integrate with external enterprise systems or web-based dashboards.
Software Requirements Specification for Reveil Page 3
2.2 Product Functions
•
User registration and authentication
•
Habit and addiction goal definition
•
Daily progress and mood tracking
•
Adaptive motivational feedback generation
•
Progress visualization and analytics
•
Notification and reminder management
2.3 User Classes and Characteristics
•
General Users: Individuals seeking habit improvement or addiction recovery; non- technical background
•
Advanced Users: Users customizing tracking parameters and goals
2.4 Operating Environment
•
Mobile devices running iOS or Android
•
Internet connectivity required
•
Backend hosted on cloud infrastructure
2.5 Design and Implementation Constraints
•
Mobile-only architecture
•
Use of React Native and TypeScript
•
Dependency on third-party APIs (OpenAI, Firebase)
2.6 User Documentation
•
In-app onboarding tutorial
•
Contextual help screens
2.7 Assumptions and Dependencies
•
Users provide accurate self-reported data
•
Continuous availability of OpenAI API
3. External Interface Requirements
3.1 User Interfaces
•
Touch-based mobile UI
•
Dashboard-style progress screens
•
Minimalist and adaptive UI components
3.2 Hardware Interfaces
•
Smartphone sensors (optional: notifications, system clock)
3.3 Software Interfaces
•
REST APIs between mobile app and backend
Software Requirements Specification for Reveil Page 4
•
API interface with AI microservice
3.4 Communications Interfaces
•
HTTPS-based communication
•
JSON data format
4. System Features
4.1 User Authentication
Priority: High
Description: Secure user registration and login via Firebase Authentication.
Functional Requirements: - REQ-1: The system shall allow users to register using email and password. - REQ-2: The system shall authenticate users securely.
4.2 Habit and Addiction Tracking
Priority: High
Functional Requirements: - REQ-3: The system shall allow users to define habits or addiction goals. - REQ-4: The system shall record daily progress entries.
4.3 Adaptive Feedback Generation
Priority: High
Functional Requirements: - REQ-5: The system shall analyze user consistency using basic analytics. - REQ-6: The system shall generate motivational feedback using rule-based logic combined with OpenAI API.
4.4 Progress Visualization
Priority: Medium
Functional Requirements: - REQ-7: The system shall display progress charts. - REQ-8: The system shall summarize weekly performance.
5. Other Nonfunctional Requirements
5.1 Performance Requirements
•
System responses shall be delivered within 2 seconds under normal conditions.
5.2 Safety Requirements
•
The system shall avoid generating harmful or encouraging content related to addiction relapse.
Software Requirements Specification for Reveil Page 5
5.3 Security Requirements
•
User data shall be encrypted in transit.
•
Authentication tokens shall be securely managed.
5.4 Software Quality Attributes
•
Usability prioritized over feature density
•
High maintainability and scalability
5.5 Business Rules
•
Each user account is personal and non-transferable.
6. Other Requirements
•
The system shall use a relational database accessed through a single ORM abstraction. PostgreSQL shall be the production driver (enabled by setting DATABASE_URL); SQLite shall be supported as a zero-configuration driver for local development, continuous integration, and instructor evaluation. The same migrations and entity definitions must run on both drivers without code changes.
•
Authentication shall be delegated to Firebase Authentication. The backend shall not store user credentials; it shall only persist the Firebase UID, email, and non-sensitive profile metadata.
Appendix A: Glossary
•
AI: Artificial Intelligence
•
API: Application Programming Interface
Appendix B: Analysis Models
B.1 Use Case Analysis (Textual)
The primary use cases of the Reveil system are defined as follows:
UC-1: User Registration and Login
Actor: User
Description: The user creates an account or logs into the system using valid credentials. Main Flow:
1.
User opens the mobile application.
2.
User enters email and password.
3.
System validates credentials via Firebase Authentication.
4.
User is redirected to the main dashboard.
UC-2: Habit or Addiction Goal Definition
Actor: User
Description: The user defines a new habit or addiction recovery goal. Main Flow:
1.
User selects "Create New Goal".
2.
User defines goal parameters (type, frequency, reminders).
3.
System stores goal data in the database.
Software Requirements Specification for Reveil Page 6
UC-3: Daily Progress and Mood Logging
Actor: User
Description: The user records daily habit completion status and optional mood input. Main Flow:
1.
User opens daily tracking screen.
2.
User marks habit completion and mood state.
3.
System stores the entry and updates analytics.
UC-4: Adaptive Feedback Generation
Actor: System
Description: The system generates motivational feedback based on user behavior. Main Flow:
1.
System evaluates recent user consistency using rule-based logic.
2.
Relevant context is sent to the AI service.
3.
OpenAI API generates motivational content.
4.
Feedback is delivered to the user interface.
B.2 High-Level Data Flow Description
The system follows a layered data flow model:
1.
The User interacts with the Mobile Application UI.
2.
The mobile application sends requests to the Backend API.
3.
The backend processes requests and persists data in the PostgreSQL Database.
4.
Behavioral summaries are forwarded to the AI Microservice.
5.
The AI Microservice applies rule-based logic and OpenAI API calls to generate feedback.
6.
The generated response is returned to the backend and forwarded to the mobile client.
This flow ensures separation of concerns between presentation, business logic, and AI-driven content generation.
Appendix C: To Be Determined List
•
Future wearable device integration