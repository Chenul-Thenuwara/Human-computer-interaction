# Setting up email

The app sends three kinds of email. They don't need Cloud Functions or a paid Firebase plan.

| Email | Sent by | What it needs |
|---|---|---|
| Resetting a password | Firebase itself | Nothing. The text is under **Authentication > Templates** in the Firebase Console. |
| Contact form messages, to you | The app's server | `SMTP_*` settings |
| "Your design is ready", to the customer | The app's server | `SMTP_*` settings and `FIREBASE_SERVICE_ACCOUNT_KEY` |

Without these settings everything else still works. Customers then see on their dashboard that a design is ready, but get no email.

## 1. Get a password for the email account

For Gmail:

1. Open your [Google account's security page](https://myaccount.google.com/security) and turn on 2-Step Verification.
2. Search for **App passwords** and create one for this app.
3. Copy the 16 characters. Your normal password won't work.

For another provider, look up its SMTP host, port, user name and password.

## 2. Add the settings

Put these in `.env.local`, or under **Environment Variables** if the site runs on Vercel:

```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-address@gmail.com
SMTP_PASS=your-app-password
CONTACT_EMAIL=where-contact-messages-go@example.com
SITE_URL=https://your-site.example
```

- `CONTACT_EMAIL` can stay empty. Messages then go to `SMTP_USER`.
- `SITE_URL` is used for the link in the email. Vercel fills it in by itself, so it is only needed elsewhere or for your own domain.

## 3. Add the service account

The server needs it to look up the customer's address, which designers never see.

1. In the Firebase Console, open **Project settings > Service accounts** and choose **Generate new private key**.
2. Put the whole JSON on one line in `FIREBASE_SERVICE_ACCOUNT_KEY`.

> [!WARNING]
> This key gives full access to your Firebase project. Never commit it or share it.

## 4. Try it

1. Restart the app.
2. Send yourself a message with the contact form.
3. As a designer, finish a test customer's request with **Save and complete**. The customer should get the email within a minute.

The email is sent only when the designer of that request finishes it, and at most three times an hour for each request.

## If nothing arrives

- Look in the spam folder.
- Look at the server's log. While developing without `SMTP_*`, contact messages are printed there instead of sent.
- "Invalid login" from Gmail means the app password is wrong or 2-Step Verification is off.
