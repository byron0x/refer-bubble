# Reopening during close skips the content entrance and link highlight

Kind: quality
Severity: low
Rule: SPEC.md M4 and M5
Target: RB-2

## Steps

1. Open the local signed-in `/site/` demo in a Chromium browser at 1440 by 900 CSS pixels with normal motion.
2. Open the referral bubble and leave it open for at least one second. Watch the three controls arrive in order
   and the band of light travel across the link.
3. Click the bubble to close it, then click it again about 85 milliseconds later, during the 160-millisecond close.
4. Watch the panel reopen. The panel grows, but the contents are already in place and the link stays dark.
5. Close it again, wait at least 260 milliseconds, and reopen it. The staged entrances and link highlight return.

Across these three opens, Chromium recorded the panel growth three times. Only the first and last opens started
`rfb-up` on the three contents and `rfb-band` on the link. M4 requires the staggered entrances and M5 calls for
one sweep each time the panel opens. The interrupted close skips both.
