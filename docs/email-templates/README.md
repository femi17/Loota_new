# Loota's Supabase email templates (4 Dec 2026)

Paste each file into **Supabase → Authentication → Emails → Templates**: pick the template, set the subject, switch the body to source/HTML and paste the whole file.

**Before you paste:** in **Authentication → URL Configuration**, the **Site URL** must be `https://www.playloota.com` (the templates build every link from it; playloota.com forwards to www since 4 Dec 2026), and the **Redirect URLs** should include `https://www.playloota.com/**` and `https://playloota.com/**`.

Every link is the "token hash" kind (`/auth/confirm?token_hash=…`): it works when the email is opened on another phone or browser than the one used to sign up, as happens when people sign up inside Facebook's or Instagram's own browser from an ad.

| Supabase template | Subject | File |
|---|---|---|
| Confirm signup | Confirm your email to start hunting | 1-confirm-signup.html |
| Invite user | You're invited to Loota | 2-invite-user.html |
| Magic Link | Your Loota sign-in link | 3-magic-link.html |
| Change Email Address | Confirm your new Loota email | 4-change-email.html |
| Reset Password | Choose a new Loota password | 5-reset-password.html |
| Reauthentication | Your Loota confirmation code | 6-reauthentication.html |

The game itself only sends **Confirm signup** and **Reset password** today; the others are there so every email Supabase can send looks like Loota.
