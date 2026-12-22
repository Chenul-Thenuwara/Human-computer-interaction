# Publishing the Firebase security rules

The rules live in [`firestore.rules`](firestore.rules) and [`storage.rules`](storage.rules). Editing those files does **not** change your live project; you have to publish them.

## Option 1: Firebase Console

1. Open the [Firebase Console](https://console.firebase.google.com/) and select your project.
2. Go to **Firestore Database > Rules**, replace the contents with `firestore.rules`, and click **Publish**.
3. Go to **Storage > Rules**, replace the contents with `storage.rules`, and click **Publish**. If the console asks to let Storage rules read Firestore, accept: the admin check needs it.

## Option 2: Firebase CLI

```bash
firebase deploy --only firestore:rules,storage --project <your-project-id>
```

## Creating the first admin

Nobody can make themselves an admin through the app. Sign up normally, then set `role` to `admin` on your document in the `users` collection from the Firebase Console.
