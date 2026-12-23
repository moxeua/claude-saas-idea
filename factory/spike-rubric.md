# Feasibility spike: written before running

Question: can a browser we run on a server tell, from outside and without any login, whether a real
business's ad and analytics tags are working, and does it give the same answer every time?

Inputs: 24 real sites that advertise (Shopify and other stores, SaaS, local services; US and EU).
Each site is visited 3 separate times from a data-centre address. Hits to ad and analytics vendors are
recorded and then stopped, so no site's reports are touched. No forms are submitted and no orders placed.

| Check | Counts as a pass for a site |
|---|---|
| A. Reads the site | The page loads (no bot wall) and at least one ad or analytics vendor is found with its account ID and a page view hit |
| B. Reads the container | If the site loads Google Tag Manager, its live version number and its list of tags are read |
| C. Sees an action | On stores: "add to cart" is pressed and at least one vendor receives an add-to-cart hit |
| D. Same answer every time | The set of (vendor, account ID) with a page view hit is identical in all 3 visits |

Pass bars: A at least 80% of sites. B at least 90% of sites with a container. C at least 70% of stores where the
button could be pressed. D at least 90% of sites that passed A: below that, a watcher would raise false alarms.
Fail on A or D means the idea is dropped or reshaped.
