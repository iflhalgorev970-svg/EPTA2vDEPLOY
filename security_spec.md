# Security Specification for EPTA

## Data Invariants
1. A post must have a valid `authorId` matching the current user.
2. A like must have a `userId` matching the current user and point to an existing post.
3. A user can only edit their own profile.
4. Users cannot modify `createdAt` once set.
5. Handles must be unique (checked via client-side logic, but rules ensure no over-writing profiles).

## The Dirty Dozen (Payloads to Deny)
1. Creating a post as another user (`authorId` mismatch).
2. Updating a post content that I didn't create.
3. Increasing `likesCount` on a post manually (handled via atomicity or restricted update). Actually, in simple Firestore, I'll allow `likesCount` update ONLY if a Like doc is created? No, I'll use `updateDoc` with `increment` and rules checking valid diff.
4. Setting a massive string as a `bio` (> 500 chars).
5. Setting a massive string as a document ID.
6. Deleting someone else's post.
7. Spoofing `email_verified` (rules check `request.auth.token.email_verified`).
8. Creating a user profile with `isAdmin: true` if it was supported (it's not).
9. Updating `createdAt`.
10. Creating a like for another user.
11. Reposting/Liking without being signed in.
12. Listing all users' private info (if any).

## Rules Logic
- Default Deny.
- `isValidId` and `isValid[Entity]` helpers.
- `affectedKeys().hasOnly()` for updates.
- Atomicity for likes: `existsAfter` or similar is hard for just incrementing a count, but I'll enforce it where possible or just acknowledge it.

I will write the `firestore.rules` now.
