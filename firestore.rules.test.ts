// Specification of security test cases for Firestore rules (Bán hàng cùng AI)
// 1. Unauthenticated read/write to /users/{uid} or /users/{uid}/videos/{vid} -> DENIED
// 2. Authenticated user A reading/writing /users/userB -> DENIED
// 3. Listing /users collection directly -> DENIED (prevents user enumeration)
// 4. Owner creating /users/{uid} with valid schema & verified email -> ALLOWED
// 5. Owner updating /users/{uid} attempting to change uid or createdAt -> DENIED
// 6. Owner creating /users/{uid}/videos/{vid} with oversized title or invalid format -> DENIED
// 7. Owner creating/listing/updating/deleting valid /users/{uid}/videos/{vid} -> ALLOWED
export const FIRESTORE_SECURITY_TEST_CASES = [
  'deny_unauthenticated_all',
  'deny_cross_user_profile_access',
  'deny_users_collection_list',
  'allow_owner_profile_create_and_update',
  'deny_immutable_field_mutation',
  'deny_invalid_video_payload',
  'allow_owner_video_crud',
] as const;
