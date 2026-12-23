# Publishing the Firebase security rules

The rules live in [`firestore.rules`](firestore.rules) and [`storage.rules`](storage.rules). Editing those files does **not** change your live project; you have to publish them.

> [!IMPORTANT]
> Publish `firestore.rules` again after updating the app. Without the newest rules, messages, change requests, design covers in shared copies and private links are refused with "Missing or insufficient permissions".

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
| `showcase` | Everyone | The design's author, and only fields without customer details | The author or an admin |
| `design_links` (private links) | Anyone who has the link. Only the owner can list theirs. | The design's author, and only fields without customer details | The owner or an admin |
| `design_requests` | The customer, their designer, admins | The customer creates it. The designer moves it forward. The customer can send a finished design back. | The customer or an admin |
| `design_requests/…/messages` | The customer, their designer, admins | The customer and their designer, as themselves. Sent messages can't be changed. | Nobody |
| `todos` | The author | The author | The author |

Deactivated accounts can't read or change any of the data that needs an account.

## Checking them

These rules have been reviewed, but not yet run against a live project. After publishing, try this once with two test accounts:

1. As a customer, request a design. As its designer, finish it.
2. As the customer, open the design, write a message and ask for changes.
3. As the designer, check that the request shows **Changes asked for**, and answer.
4. Create a private link, and open it in a private browser window. Then turn it off and reload.
5. With a third account, open the customer's design address. It must be refused.

## Creating the first admin

Nobody can make themselves an admin through the app. Sign up normally, then set `role` to `admin` on your document in the `users` collection from the Firebase Console.
