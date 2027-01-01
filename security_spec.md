# Firestore Security Specification — Bán hàng cùng AI

## Access Control Model
- **Default Deny**: All unspecified paths are explicitly denied (`match /{document=**} { allow read, write: if false; }`).
- **Authentication & Verification**: All write operations require an authenticated Firebase Auth user with a verified email (`request.auth != null && request.auth.token.email_verified == true`).
- **Strict Ownership Isolation**:
  - `/users/{userId}`: Only the authenticated owner (`request.auth.uid == userId`) can `get`, `create`, `update`, or `delete` their own profile. Collection-wide `list` on `/users` is denied to prevent user enumeration.
  - `/users/{userId}/videos/{videoId}`: Only the authenticated owner (`request.auth.uid == userId`) can `get`, `list`, `create`, `update`, or `delete` their own saved videos.

## Schema & Integrity Validation
- **ID Validation**: Document IDs (`userId`, `videoId`) are strictly validated against safe alphanumeric/hyphen/underscore regexes (`^[a-zA-Z0-9_-]{1,128}$`).
- **UserProfile**: Strict `hasAll`/`hasOnly` keys (`uid`, `email`, `displayName`, `photoURL`, `provider`, `preferredLang`, `createdAt`, `updatedAt`), string length limits, enum validation (`provider`, `preferredLang`), immutable `uid` & `createdAt`, and server timestamp enforcement (`request.time`).
- **SavedVideoDoc**: Strict `hasAll`/`hasOnly` keys, string length limits, enum validation (`format`, `aspectRatio`), numeric bounds (`duration` 15..300, `sceneCount` 1..20), immutable `id`, `userId`, `createdAt`, and server timestamp enforcement.
