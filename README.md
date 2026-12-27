# Chal Raha Hai? · Official notice index

[Dashboard](https://deep28777.github.io/chalrahahai/) · [Public JSON](notices.json) · [Update runs](../../actions/workflows/refresh.yml)

The scheduled job checks the [PIB press release feed](https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3) twice an hour and the [NTA notice board](https://nta.ac.in/NoticeBoardArchive) about every six hours. Scheduling is best effort. The index only includes matching headlines, official links, topic IDs and timing metadata. It retains up to 150 entries from 90 days. The NTA date comes from the file name. PIB timestamps represent discovery time.

A failed source keeps its previous successful check time and recent items. Missing notices do not indicate service availability. This project is independent of the Indian government. No user reports, credentials, applicant details or automatic checks of restricted portals are involved.

Use Actions → Refresh public notices → Run workflow to refresh manually. The standard public Linux job uses the built-in repository token only here.
