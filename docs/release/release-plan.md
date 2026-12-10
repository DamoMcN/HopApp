# HOP App – Release Plan and Release Burndown

Release 1.0 was planned for the end of Academic Week 12 (11 December 2026). All 43 product stories (111 story points) in the backlog were delivered by the end of Sprint 6, so Sprint 7 was used for the release and the SA05 submission.

Source: Jira SCRUM board (sprints and story point estimates). Maintained by Oleksandra Odrikovska (Product Owner), SCRUM-149.

## Release burndown

![Release burndown](release-burndown.png)

Data: [release-burndown.csv](release-burndown.csv)

## Planned against delivered, per sprint

| Sprint (Jira name) | Academic week | Dates | Points planned | Points completed | Points remaining | Sprint goal |
| --- | --- | --- | --- | --- | --- | --- |
| Sprint 1 (Development 1 Week) | Reading Week | 26 Oct – 1 Nov | 26 | 26 | 85 | Starting development |
| Sprint 2 (Development 1 Week 2) | Week 7 | 2 – 8 Nov | 21 | 21 | 64 | Continue the Card page and start the Map |
| Sprint 3 (Development 1 Week 3) | Week 8 | 9 – 15 Nov | 22 | 22 | 42 | Map page with real-time updates and buses |
| Sprint 4 (Development 1 Week 4) | Week 9 | 16 – 22 Nov | 21 | 21 | 21 | Finish Map and Navigation, start Ticket Management |
| Sprint 5 (Development 1 Week 5) | Week 10 | 23 – 29 Nov | 13 | 11 | 10 | Finish pages and prepare for polishing |
| Sprint 6 (Development 1 Week 6) | Week 11 | 30 Nov – 6 Dec | 10 | 10 | 0 | Polish the app and fix bugs |
| Sprint 7 (SubAssignment 05 Preparation) | Week 12 | 7 – 11 Dec | 0 | 0 | 0 | Release and SA05 submission |

Average velocity over Sprints 1–6: 18.5 points per sprint (111 / 6).

## Stories delivered in each sprint

| Sprint | Epic | Stories (Jira key, points) |
| --- | --- | --- |
| 1 | Login and Authentication | SCRUM-81 Essential Fields – Log In (1), SCRUM-82 Essential Fields – Sign In (1), SCRUM-83 Calculating Recommended Type of Card (3), SCRUM-84 Pop-Up with Types of Card (3), SCRUM-85 Support Top Up (3) |
| 1 | Card Management | SCRUM-86 Transaction History (3), SCRUM-87 Topping Up with a Saved Card (3), SCRUM-88 Seeing Card Details (3), SCRUM-89 Control Card Status (1), SCRUM-90 Fast Top-Up (1), SCRUM-140 Card page layout (1), SCRUM-141 Connect Auth Pages with Database (3) |
| 2 | Card Management | SCRUM-91 Saving a Payment Card (1), SCRUM-92 Card Expiry (3), SCRUM-93 Notification When Topped Up (3), SCRUM-94 Set Up Recurring Payments (3), SCRUM-95 Automatic Top-Up When Balance Is Below €1 (5) |
| 2 | Map and Navigation | SCRUM-107 View Nearby Bus Stops (3), SCRUM-108 View Current Location (3) |
| 3 | Map and Navigation | SCRUM-110 View Next Bus Waiting Time (5), SCRUM-111 Check Bus Delays and Status (5), SCRUM-112 Receive Bus Status Notifications (5), SCRUM-115 View Bus Routes, Stops, Destinations (3), SCRUM-116 Save Favourite Bus Stops or Routes (1), SCRUM-144 City Buses Displayed on Map (1) |
| 3 | Account & Settings | SCRUM-125 Contact Support (1), SCRUM-126 FAQ (1) |
| 4 | Map and Navigation | SCRUM-113 Find Alternative Route or Buses (5), SCRUM-114 Search for a Bus Stop (3), SCRUM-117 View Accessible Stops and Routes (3) |
| 4 | Ticket Management | SCRUM-119 Choose a Bus Route (3), SCRUM-120 Date & Time of Ticket (1), SCRUM-121 Hop Up Priority Payment (3), SCRUM-122 QR Code of Ticket (3) |
| 5 | Ticket Management | SCRUM-123 Notification – Confirmation/Decline (1) |
| 5 | Account & Settings | SCRUM-127 Search in Settings (3), SCRUM-131 Change App Theme (3), SCRUM-132 Customise Bottom Navigation Bar (1), SCRUM-133 Choose Main Page (3) |
| 6 | Account & Settings | SCRUM-128 View and Edit Account Details (1), SCRUM-129 View and Edit Account Settings (1), SCRUM-130 Biometric Login (5) |
| 6 | Ticket Management | SCRUM-124 Offline Ticket Memory (3) |

## What changed and why

| Sprint | Change |
| --- | --- |
| 5 | SCRUM-128 and SCRUM-129 (2 points) were not finished and were carried over to Sprint 6, so 11 of the 13 planned points were completed. |
| 6 | Sprint 6 took the 2 carried-over points plus the last 8 points in the backlog. Biometric Login (SCRUM-130) was adapted because HOP is a website and cannot use the phone's fingerprint or face ID directly. |
| 7 | No product stories were left, so the sprint covered the release, the SA05 assignment work and the submission. |

## Left for the next release

The product backlog is empty: every story planned for Release 1.0 was delivered. Ideas the team agreed to keep for a future release, not yet written as Jira stories:

- Password reset by email (needs an email service)
- A real payment provider instead of test card payments
