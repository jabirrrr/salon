# Style photos — safety rules in plain words

Decision **PHO-1** (2026-11-24, developer) · change **CH-020** · risks **RK-31–RK-34** · PRD D12, §13, BR-075, BR-077–BR-080, AC-19.
Written by the QA & docs session while the feature was being built. **Nothing here has been tested yet.**

## The one rule above all others
**Demo only, with sample images only.** No photo of a real customer, a real person or a real face is ever uploaded — not on the laptop, not in tests, not in a demo. Real use needs **Razeen's written OK and a privacy/consent notice** first.

## What a photo is for
A picture of the **finished hairstyle**, so the next stylist can repeat it. It is an internal style reference only — never shown to the public, never used in marketing (PRD BR-079).

## Who does what
| Who | Upload | See | Withdraw |
|---|---|---|---|
| Stylist | Yes — on **their own** booking, once it has **started or is completed**; the customer's consent must be on record, or the stylist records that it was given **in person** with the upload (PHO-2, who and when are saved) | Photos they took | Yes (own) |
| Branch manager | No | **None** (owner and the stylist who took it only, 2026-11-25, PHO-3) | No |
| Owner | No | All branches of the salon | Yes (any) |
| Receptionist | No | **None** — not on any screen, not by typing a photo address | No |
| Another salon | No | None | No |

## What is checked when a photo is uploaded
- The customer has photo consent recorded. If not, the upload is refused ("No photo consent").
- File type is **JPEG, PNG or WebP**; size **2 MB or less**. Anything else is refused in plain words.
- Hidden information inside the file (EXIF — camera, date, **GPS location**) is **removed** before saving.
- The file gets no public web address; it is only sent to a signed-in person who is allowed to see it.

## Where photos are kept, and for how long
- On the **laptop**, in the folder `salon-app/uploads/`. This folder is **git-ignored**, so photos never go into the project's history.
- They stay **until they are withdrawn**. There is no automatic expiry.

## What is NOT done (know these limits)
| Not done | What it means |
|---|---|
| No image analysis | The app does not look at what is in the picture. It cannot tell a hairstyle from a face. People must follow the "finished style only" rule (RK-34) |
| No automatic expiry | Photos stay until someone withdraws them |
| No cloud storage, no backup | If the laptop is lost or wiped, the photos are gone; the app can't go online with photos as it is (RK-32) |
| No consent capture screen | Consent comes from the seed (Karthik C3 has it; Asha and Ravi don't). There is no screen yet to **record** or **withdraw** a customer's consent (PRD OQ-15, BR-078, BR-080) |
| No image library for metadata removal | The removal code was written by hand for the three allowed formats (RK-33) |

## Questions still open (for the developer and Razeen)
1. PRD BR-078 and AC-12 say photos are **hidden and kept, never deleted**. Does "withdraw" in PHO-1 hide the photo (record kept) or delete the file? Record the answer here.
2. Who may withdraw a photo: the stylist who uploaded it, the branch manager, the owner?
3. When real use is approved: where will photos be stored, how long kept, and what does the customer notice say?
