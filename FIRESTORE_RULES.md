# Publishing the Firebase security rules

The rules live in [`firestore.rules`](firestore.rules) and [`storage.rules`](storage.rules). Editing those files does **not** change your live project; you have to publish them.

> [!IMPORTANT]
> Publish both files again after updating the app. Without the newest rules, these are refused with "Missing or insufficient permissions": sending, changing, approving and declining requests, messages with photos, versions, favourites and settings, saved rooms, designer pages, and the admin's messages and history.

## Option 1: Firebase Console

1. Open the [Firebase Console](https://console.firebase.google.com/) and select your project.
2. Go to **Firestore Database > Rules**, replace the contents with `firestore.rules`, and click **Publish**.
3. Go to **Storage > Rules**, replace the contents with `storage.rules`, and click **Publish**. If the console asks to let Storage rules read Firestore, accept: the admin check needs it.

## Option 2: Firebase CLI

```bash
firebase deploy --only firestore:rules,storage --project <your-project-id>
```

## What the rules allow

| Data | Read | Create and change | Delete |
|---|---|---|---|
| `furniture`, `settings/site` | Everyone | Admins | Admins |
| `users` | The person, admins, and everyone signed in for designers | The person, but never their own role or status. Admins can change both. | Admins |
| `designs` | The author, admins, and the customer whose request it answers | The author | The author |
| `designs/…/versions` | The author and admins. The customer sees only the ones they are offered. | The author | The author |
| `room_sets` (saved rooms) | The person who made it | The person creates it. It can't be changed. | The person |
| `user_settings` | The person | The person, and only known settings | The person |
| `designer_profiles` | Everyone | The designer, about themselves. Only admins can hide one. | The designer or an admin |
| `showcase` | Everyone | The design's author, and only fields without customer details | The author or an admin |
| `design_links` (private links) | Anyone who has the link. Only the owner can list theirs. | The design's author, and only fields without customer details | The owner or an admin |
| `design_requests` | The customer, their designer, admins | The customer creates it, and can change it until the designer answers. See the steps below. | The customer or an admin |
| `design_requests/…/messages` | The customer, their designer, admins | The customer and their designer, as themselves. Sent messages can't be changed. | Nobody |
| `contact_messages` | Admins | The server creates them. Admins can only mark them as answered. | Admins |
| `invites` | Admins | Only the server | Admins |
| `admin_log` | Admins | Admins, as themselves. Entries can't be changed. | Nobody |
| `todos` | The author | The author | The author |

**Steps of a request**

| Who | From | To |
|---|---|---|
| Designer | `pending` | `in_progress` or `declined` |
| Designer | `in_progress`, `changes`, `completed`, `approved` | `in_progress` or `completed` |
| Customer | `pending`, `in_progress`, `changes` | `cancelled` |
| Customer | `completed` | `approved` |
| Customer | `completed`, `approved` | `changes` |

Admins can change any request. Moving one to another designer goes through the server, which also moves the design.

**Files in Storage**

| Folder | Read | Upload |
|---|---|---|
| `furniture`, `models` | Everyone | Admins, up to 20 MB |
| `furniture-images`, `site` | Everyone | Admins, up to 5 MB |
| `request-photos` | People who are signed in and have the address | People who are signed in, under their own ID. JPEG, up to 5 MB. |
| `profile-photos` | Everyone signed in | People who are signed in, under their own ID. Pictures, up to 5 MB. |

Deactivated accounts can't read or change any of the data in Firestore that needs an account.

## Checking them

These rules have been reviewed, but not yet run against a live project. After publishing, try this once with two test accounts:

1. As a customer, request a design with a budget and a photo. As its designer, accept it, keep a version, offer it to the customer, and send the design.
2. As the customer, open the design, compare the version, write a message with a photo and ask for changes.
3. As the designer, check that the request shows **Changes asked for**, and send the design again. As the customer, approve it.
4. Create a private link, and open it in a private browser window. Then turn it off and reload.
5. With a third account, open the customer's design address. It must be refused.
6. As an admin, change the site content, then look at **History**.

## Creating the first admin

Nobody can make themselves an admin through the app. Sign up normally, then set `role` to `admin` on your document in the `users` collection from the Firebase Console.
