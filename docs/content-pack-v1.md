<!-- RR-432 · a WORD-FOR-WORD copy of sections 1, 2, 3 and 6 (plus §7: the extra UI texts the owner approved on 4 Dec 2026) of C:\Projects\_handoffs\Zesty_Content_Pack_v1_2026-12-04.md
     (the owner's Content Pack v1, 4 Dec 2026). The site's form texts, privacy notice and ready-made replies must match it:
     scripts/gates/form-text-gate.mts fails the build when they do not. Change the Content Pack first, then copy it here again.
     RR-433 (5 Dec 2026): §3 gained the owner-approved paragraph "Public 'available for hire' posts" (word for word from the
     RR-433 command, docs/rr-433-command.md) and "Last updated" became the deploy date.
     RR-436 (owner + Saniha decisions, 8 Dec 2026, docs/rr-436-command.md point 9): the [1 working day] promise is replaced by
     "A recruiter will get back to you soon." (no time promise until the owner confirms one); §3's [full address] is the real
     address and "Last updated" is filled with the deploy date by the page ([deploy date]); §4 (fake job offers) and §5 (daily
     LinkedIn post) are copied word for word from the pack. With the licence OFF (src/lib/site-settings.ts) the site drops
     "On-site abroad" from §2A field 9 and the sentence "Ours is [OEP licence number]." from §4 point 2. -->


# 1 · Job categories (site filter + radar setting)

Tech & IT · Sales & Business Development · Marketing · HR & Recruitment · Finance & Admin · Customer Support · Operations · Healthcare · Engineering & Trades · Other

# 2 · Form texts

## 2A · Company form — "Request talent"

**Heading:** Tell us who you need
**Sub-line:** It takes about two minutes. A recruiter will get back to you soon.

Fields and labels (in this order):
1. Company name
2. Your name
3. Work email
4. Phone / WhatsApp (with country code)
5. Company country
6. Role(s) you need, e.g. "2 React developers"
7. Category
8. How many people: 1 · 2–5 · 6–10 · More than 10
9. Work type: Remote · On-site in Pakistan · On-site abroad · Hybrid
10. Job location (city, country), shown only for on-site
11. Start date (optional): As soon as possible · Within a month · Later
12. Budget or salary range (optional), with a currency selector
13. Job description (optional): paste it or attach a PDF/Word file
14. How did you hear about us? (optional): LinkedIn · AlmiWorld · Referral · Google · Other
15. ☐ *(required)* I agree that The Zesty Solutions may use these details to answer my hiring request.

**Button:** Send request
**Success message:** Thank you. We have your request. A recruiter will get back to you soon.

## 2B · Candidate form — "Apply" / "Send your CV"

**Heading:** Apply in two minutes
**Sub-line:** Free for you, always. Upload your CV in any format: PDF, Word, or a clear photo of a paper CV.

Fields and labels:
1. Full name
2. Phone / WhatsApp (with country code)
3. Email (optional)
4. Where do you live now? (city, country)
5. Main skill / category
6. Years of experience: 0–1 · 1–3 · 3–5 · 5–8 · 8+
7. Open to (tick any): Jobs in Pakistan · Jobs abroad · Remote jobs
8. Your CV (PDF, DOC, DOCX, JPG or PNG; max 5 MB)
9. Expected salary (optional)
10. ☐ *(required)* Keep my CV for 6 months to match me with jobs. Share it with an employer only after asking me. I can ask you to delete it at any time.
11. ☐ *(optional)* Keep me in your talent pool for 12 months.

**Under the CV field:** No CV yet? **Make one free on AlmiCV →** (opens almicv in a new tab; up to 3 free CVs)
**After a CV is read:** We read this from your CV. Please check it and fix anything that is wrong.
**Button:** Send my application
**Success message:** Thank you. A recruiter will review your CV, and you will hear back from us either way.

# 3 · Privacy notice (APPROVED by the owner, 4 Dec 2026)

**Privacy notice — The Zesty Solutions**
*Last updated: [deploy date]*

**Who we are.** The Zesty Solutions is a recruitment agency based in Lahore, Pakistan (89-D Broadway, DHA Phase 8, Lahore, Pakistan, hiring@thezestysolutions.com). We decide how your information is used. Our website runs on technology provided by AlmiWorld, which stores the data for us and does not use it for anything else.

**What we collect.**
- **Job seekers:** the details in the application form and your CV.
- **Employers:** the details in the request form.
- We do not collect more than the form asks for.

**Public 'available for hire' posts.** We also read public posts in which people say they are looking for work, such as the monthly "Who wants to be hired?" thread on Hacker News. We keep only what the person wrote in that post. If we contact you because of such a post, we tell you where we found it. We delete your details if you ask, and automatically after 6 months.

**Why we use it.** Only to match people with jobs and to answer hiring requests. We never sell your information and never use it for advertising.

**Who sees your CV.** Our recruiters. We share your CV with an employer **only after asking you first**.

**How long we keep it.**
- Applications: 6 months.
- If you join our talent pool: 12 months.
- After that, your CV and details are deleted automatically.
- Employer requests are kept as long as we work together, and for up to 2 years after the last contact.

**Your choices.** You can ask us at any time to show you, correct or delete your information. Email hiring@thezestysolutions.com with the subject "My data", or use the "Delete my data" link. We will do it within 30 days.

**Security.** CVs are stored privately, never on public links, and only our team can open them.

**Fees.** We never charge job seekers. Employers pay for our service.

**Changes.** If this notice changes, we will update the date at the top.

# 4 · Page: "How to spot a fake job offer"

**Title:** How to spot a fake job offer
**Intro:** Fake job offers cost people money and sometimes much more. Before you send money or documents to anyone, check these points.

1. **You should never pay to apply.** A real employer or licensed agency does not ask for an "application fee", "registration fee" or "file charges" before you have a real, written offer. We never charge job seekers anything.
2. **Check the licence.** Anyone who sends workers abroad from Pakistan must hold an Overseas Employment Promoter (OEP) licence from the Bureau of Emigration & Overseas Employment. Ask for the licence number, and check it with the Bureau (beoe.gov.pk) or a Protector of Emigrants office. Ours is [OEP licence number].
3. **Get the offer in writing.** A real offer names the employer, the job, the salary, the city and the contract length. A WhatsApp voice note is not an offer.
4. **Be careful with "too good to be true".** A very high salary, no interview, or "visa guaranteed in 3 days" are warning signs.
5. **Never hand over your original passport** to someone who is not a licensed agency or the embassy.
6. **Check the email address.** Real companies write from their own domain, not from a free email address, and their website matches the company name.
7. **If something feels wrong, stop and ask.** You can email us at hiring@thezestysolutions.com and we will tell you honestly what we see.

**Footer line:** The Zesty Solutions only posts jobs that the employer has confirmed to us. Every job shows its closing date.

# 5 · Daily LinkedIn post (template the admin fills in)

Rules:
- Use only jobs confirmed today or still open.
- 1 to 5 jobs per post.
- No post on a day with no confirmed jobs.
- Never invent numbers.

```
We're hiring! [N] new role(s) at The Zesty Solutions:

🔹 [Job title] — [City/Remote] ([Work type])
🔹 [Job title] — [City/Remote] ([Work type])

✅ Employer-confirmed roles
✅ No fee to apply, ever

Apply here: [short job link]
Know someone who fits? Tag them below.

#Hiring #Jobs #TheZestySolutions #[Category] #[City]Jobs
```

For a post from AlmiWorld's page, add this first line: "Via our partner The Zesty Solutions:".

# 6 · Ready-made replies (admin, copy-to-WhatsApp/email; the system sends nothing itself)

- **Received:** Hi [Name], thank you for applying for [Job title] at The Zesty Solutions. We have your CV and will get back to you either way within [5 working days].
- **Shortlisted:** Hi [Name], good news: your profile is shortlisted for [Job title]. Can we call you on [day] to discuss the next step?
- **Not selected:** Hi [Name], thank you for your interest in [Job title]. This time the employer chose another candidate. With your permission, we will keep your CV for similar roles for 6 months.
- **Employer, request received:** Hi [Name], thank you for your hiring request for [Role]. We are on it and will share suitable profiles within [X days].

# 7 · Extra UI texts (APPROVED by the owner, 4 Dec 2026)

Short texts the forms need that §2 does not give. They were listed in the RR-432 report and approved by the owner on 4 Dec 2026. {…} is filled in by the page.

**Candidate form**
- Applying for: {job title} — {employer} · {location}   (when the candidate comes from a job card)
- Choose one   (empty category choice) · —   (empty optional choices)
- Uploading your CV… · Reading your CV… · Uploaded: {file name} · Sending…
- Save this private link now: it is shown only once. With it you can see or delete your application and CV at any time.
- Copy the link

**Company form**
- Choose one · — · Uploading… · Sending…

**Error lines**
- Please check the highlighted field.
- Please choose your CV file first.
- Please tick the box to agree that we keep your CV for 6 months. We cannot accept your application without it.
- Please tick the box to agree that we may use these details to answer your hiring request.
- This file is larger than 5 MB. Please send a smaller file.
- Please send your CV as PDF, DOC, DOCX, JPG or PNG.
- Please attach the job description as PDF, DOC or DOCX.
- The file is empty.
- Please choose the file again.
- Start the upload again.
- The upload did not work. Please try again.
- The upload stopped. Please check your connection and try again.
- We could not reach the server. Please check your connection and try again.
- Something went wrong. Please try again.
- Something went wrong on our side. Please try again in a minute.
- The form is not available right now. Please email hiring@thezestysolutions.com.
- Too many tries from this connection. Please wait an hour and try again, or email hiring@thezestysolutions.com.

**/my-application (Manage or delete my application)**
- Open the private link you saved when you applied. Without it, email {email} with the subject "My data", and we will do it within 30 days.
- One moment…
- We hold the application of {name} for {job title}, sent on {date}, with your CV.
- Delete my data
- This deletes your application and your CV at once. It cannot be undone.
- Your application and your CV are deleted. We no longer hold them.
- We hold no application for this link. It may already be deleted. If you think we still hold your data, email {email} with the subject "My data".

**Admin labels**
- Candidate · Company · Role(s) · Category · Job · Status · Sent · Work type · Role contains · Notes · Save
- Statuses: New (applications) / New request (requests) · Reviewed · Shortlisted · Interview · Placed · Not selected
- Download CV ({kind}, {size} KB)
- Delete this candidate · Delete candidate and CV · Delete this request · Delete request
- Deletes the application and the CV at once. It cannot be undone.

**Home page**
- The CV card shows the §2B heading and sub-line with a "Send your CV" button (it replaced "Coming soon — email us your CV…").

**Site wording, set by the RR-432a command (fully international; not part of the 4 Dec list above)**
- We connect top tech talent from Pakistan with employers worldwide, through remote hiring, staff augmentation and onsite placements.
