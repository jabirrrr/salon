# BRIEF: Salon Desk welcome page

> **Interviewed in part, the rest self-authored under explicit creative delegation** (14 Dec 2026). Mohamed answered the page type, audience, look, structure and demo route (verbatim below). For everything else he asked for "a design plan which should be suitable for our product", so those answers are **authored decisions**, marked as such, and he can change any of them.

## The product (facts, not marketing)
- **Salon Desk:** booking software for salons with several branches.
- **Front desk:** a day view per branch where a stylist can never be double-booked (the database itself refuses overlaps).
- **WhatsApp:** customers book by tapping buttons (branch, service with price, preferred stylist, time).
- **Roles:** owner, general manager, branch manager, receptionist, and the stylist on a phone.
- **Payments:** after the visit, by a Pay button in WhatsApp, a QR code at the desk, or cash, card or UPI marked by the desk.
- **Privacy:** each salon's data is kept apart.
- **Scale:** the screens are designed for up to 30 branches.
- **Not claimed:** prices, customer counts, testimonials and statistics. None exist yet, so none appear.
- **Brand:** wordmark "Salon Desk", logo blue `#4F5BD5`, app navy `#16162E`, app face "Outfit".

## Audience and the one action (interview)
- **Who:** salon owners with several branches, deciding whether to use Salon Desk.
- **Answer:** "Salon owners → 'Book a demo'".
- **Action label, used everywhere:** **Book a demo**. It opens the visitor's own email app with a ready message, which includes the branch count they chose on the page. Answer: "Opens an email".
- **Page type:** "Welcome page before sign-in".

## The eight topics
1. **Vibe.** User, verbatim: "premium, cinematic, scroll-driven … immersive, modern and visually impressive without sacrificing usability." *Authored references:* a salon at closing time when the last client leaves; the calm of a well-run front desk on a busy Saturday.
2. **Scroll journey.** *Authored:* the owner's own Saturday, then the chaos named, then everything landing in one calendar, then WhatsApp booking by itself, then every role, then payments and trust, then Book a demo.
3. **Energy curve.** *Authored:*
   - calm, warm open;
   - rising noise in the Saturday act;
   - the peak (loud motion, then sudden calm);
   - light and playful in the WhatsApp act;
   - steady through roles;
   - quiet in trust;
   - warm and still at the close.
4. **Feelings and the one moment.** *Authored.* See the feeling curve and peak below.
5. **What no site they have seen does.** *Authored:* the page physically shows the product refusing a double booking. A booking aims at a taken slot, is refused, and slides into the next free time.
6. **Distance from premium-minimal.** User: "premium, cinematic". Cinematic premium with restraint, not maximalist.
7. **One world or distinct scenes.** User, verbatim: "Use separate scenes connected through beautiful scroll-triggered transitions. Implement layered 3D parallax effects, where foreground objects, backgrounds and decorative elements move at different speeds to create realistic depth. Include pinned sections, smooth image scaling, cinematic reveals, staggered typography animations, and interactive transitions controlled by scroll progress. … Use GSAP ScrollTrigger where appropriate. Ensure smooth performance, responsive mobile layouts and accessibility."
8. **Assets.** None (fictional data only). All photography is generated with Gemini (`gemini-nano-banana-3`) from one style preamble. Product surfaces are real markup computing from labelled sample data, never screenshots posing as live.

## Look (interview)
- **Answer:** "Warm cinematic salon". Low-key: one warm key light, deep shadows, golden-hour practical bulbs, film grain.
- **Page colours (authored):**
  - navy-black ground;
  - warm cream type;
  - **one accent, the brand's own cobalt-violet**, cool against the warm photographs. Chosen over brass to avoid the cream-and-brass default.

## Feeling curve (written before the acts)
| Act | Feeling | What on screen causes it |
|---|---|---|
| 1 Recognition | Pride, "that's my salon at its best" | A golden-hour salon. The camera pushes in, the planes separate, the headline slips behind the stylist |
| 2 Tension | Unease | Saturday, assembled line by line: three branches, one phone, a paper diary. Scraps pile up around the words |
| 3 Turn (**peak**) | Relief, then awe | The scraps fly into one calm calendar. One booking aims at a taken slot, is refused and slides to the next free time |
| 4 Substance | Delight | A WhatsApp conversation books a haircut by itself as you scroll, inside a phone |
| 5 Range | Confidence | One app per role, travelling sideways: owner, general manager, branch manager, receptionist, stylist |
| 6 Trust | Calm (authored quiet) | Paid by tap or QR, each salon's data kept apart. Short, still, few words |
| 7 Close | Warm resolve | The salon at night, lights on, ready for tomorrow. Pick your branches, then Book a demo. It holds; no fade |

**Authored silence:** act 6 is deliberately quiet and short, and is not dead scroll. The pause before act 3 is the tension act's last held line.

## The peak
- **What a visitor would tell a friend:** "The whole messy Saturday flew into one calendar, and the double booking just bounced off."
- **Lives in:** act 3, with the largest scroll span on the page.

## Tell-someone sentence
"It's the site where a messy Saturday flies into one calm calendar, and the double booking just bounces off."
