# Regional analytics review

Reviewed December 12, 2026 for this independent US academic website. This is an implementation assessment of published requirements, not a legal certification or a reusable rule for commercial websites.

## Scope and decision rule

Use only free Google Analytics and Google Tag Manager, with no visitor popup, notification, consent banner or manual enabling. Preserve the website footer exactly as it was. The owner declined a proposed visible analytics/privacy/opt-out footer line; countries whose assessed basis needs that arrangement remain disabled. The public privacy page can be updated, but its unlinked availability is not treated as a substitute for a legally required prominent notice.

The [decision registry](analytics-region-review.csv) includes all 249 ISO country/territory codes so omissions are explicit. Broad worldwide screening used the [Cookie Rocks index](https://cookierocks.com/laws/prior-consent/) and [Consent World Map](https://www.lukaswojcik.com/consent-weltkarte/?lang=en), then current statutes, regulators and country analyses to assess additions and conditional candidates. This does **not** mean 249 individual legal opinions: `blocked-consent-screen` is a screening result; `blocked-unverified` is an evidence gap. Neither is a claim that every kind of analytics is prohibited there. Non-ISO or unrecognized regions default to denied.

No cookie-specific law is not sufficient by itself. The review also considered applicable personal-data rules, commencement dates, controller scope, Google's processing role, international processing, notice/objection requirements and local registration or representative obligations. Examples where broad cookie charts proved insufficient include Brunei, Myanmar, Iran, Palestine, Somalia and Liberia.

The implementation's source of truth is [analytics-regions.json](../config/analytics-regions.json). It records each enabled region, rationale and sources. `node scripts/build-analytics-regions.mjs` generates both [the GTM template source](../config/gtm-regional-analytics.js) and the static list on the privacy page. The website does not contact any research site, legal database, geolocation vendor or consent platform.

## Enabled scope

The current policy enables 45 countries and territories, including the original US, Australia and New Zealand. It includes countries and territories with no operative applicable general prior-consent regime for this private, nonsensitive statistical use, relevant limited statutory scope/exemptions, or requirements satisfied by information available on request. Some entries have weaker evidence than others: Afghanistan, Eritrea, Guinea-Bissau, South Sudan and Sudan have limited or opaque current-law information. Those limits are preserved in the policy evidence rather than described as absence of all privacy obligations.

Important scope distinctions: the Marshall Islands has a 2025 law covering government and its contractors; Vatican law DCLVII addresses Governatorate processing. Neither is classified as having no law. Belize's decision is specific to this small, noncommercial academic operator. Aruba's Article 4 information requirement is on request. Enacted laws not yet commenced are distinguished from jurisdictions without enacted legislation.

India is temporary: its grant ends May 12, 2027 at 00:00 UTC, before substantive DPDP duties begin. [Official commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf). Sri Lanka's grant ends December 31, 2026 at 00:00 UTC, before sections 2–3 and Parts I/III commence January 1, 2027. [Official DPA implementation status](https://www.dpa.gov.lk/Background). Other parts have different commencement dates; this is not a statement that the whole Act starts then.

GTM uses its timestamp API for these cutoffs. The client also stops measurement on pages left open across a transition, checks resumed pages and outgoing custom events, and prevents delayed reactivation. To avoid requiring a visitor's precise region in browser code, all pages already open across that transition stop until their next ordinary navigation; fresh pages then use the updated GTM regional rule. Timing depends on the browser clock and execution; it is not a trusted server-side legal clock.

## Countries deliberately left off

The registry records reasons and sources. These groups explain the substantive exclusions:

* **Notice/objection dependent:** Hong Kong, Japan, Singapore, Taiwan, Brazil, Bermuda, Seychelles, Ukraine, Canada and Puerto Rico. Some have defensible non-consent grounds, but the assessed implementation needed a prominent disclosure or accessible objection arrangement the owner declined. They are not classified as universally consent-only countries.
* **Additional formalities:** examples include Bahamas, Cayman Islands, Caribbean Netherlands, Curaçao, Sint Maarten, Saint Lucia, Bosnia and Herzegovina, Georgia and Jersey (local representation); Ghana, Mauritius and Tanzania (registration/fees); Philippines (notarized sworn exemption undertaking); Malawi (prior DPIA submission); Comoros, Madagascar, Mauritania and Rwanda (processing/transfer formalities). No new regulator account, filing, legal attestation, representative or payment was made.
* **Transfer or commencement uncertainty:** examples include Barbados, Macao, Uzbekistan, Dominica, Kiribati, Tonga and Vanuatu. A generic Google processor agreement is not assumed to resolve every country's additional authorization or destination rules.
* **Consent and statutory scope:** the EEA and other screened opt-in jurisdictions remain denied for this cookie-based GA4 setup. Bangladesh's newer law supersedes older no-law summaries. Bhutan's ICMA has a written-permission requirement. North Korea and remaining unverified territories stay denied rather than inferred eligible.

The UK has a newer statistical-cookie exception. It does not establish eligibility for standard GA4's retained user/event records, even with two-month retention; [ICO guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/) limits retention of individual-level information after aggregation. Switzerland also has non-consent statistical routes with conditions not established for this configuration; [FDPIC guidance](https://www.edoeb.admin.ch/en/cookie-guidelines-updated-version). Google's [EU user-consent policy](https://www.google.com/about/company/user-consent-policy/) does not itself say every Swiss analytics cookie always requires consent; its cookie provision is qualified by applicable law.

## Collection and safeguards

Purpose: understand aggregate use of academic pages and resources and improve the website. No advertising, sales of data, cross-site identity matching, User-ID, form text, email addresses, Papercade answers, precise device location or individual visitor investigations. Approximate country/region/city is Google's network estimate, not verified residence or GPS.

Google processes statistical browser/device information and events under the accepted processor terms. Account UI on December 12 confirmed all optional data-sharing categories off, with the Data Processing Terms accepted December 9. Google necessarily processes data to operate and protect the Analytics service; this is not a claim that no data leaves the browser or that Google performs no service-related processing.

The client sets cookies to 60 days without renewing expiry on each visit. Legacy longer-lived GA cookies are cleared once before loading the container; a migration marker is saved only after regional activation. GA4 user and event retention are two months, with user retention reset disabled, as saved and confirmed in the Google UI. Aggregate reporting has different retention and may remain longer.

GPC, Do Not Track, saved refusal and `?analytics=off` stop the loader. The privacy page contains an optional refusal link without an overlay or notification. Owner exclusion remains browser-specific; testing flags are preserved for the active developer filter. Unknown regions deny analytics and all advertising storage globally. Both the Google Analytics tag and the event-activation tag require an additional `analytics_storage` grant; denied regions do not merely send GA cookieless pings. GTM itself still receives network information to apply its regional rules when not blocked by a saved refusal or privacy signal.

## Verification

`node --test tests/site-analytics.test.mjs tests/analytics-regions.test.mjs` covers grants matching the reviewed policy, denied/unknown regions, advertising always denied, both legal-transition cutoffs, open-page shutdown, refusal/owner/debug behavior, short retention and one event per interaction. These tests verify the code and template rules, not a live IP connection from every enabled country. Publishing the exact tested template and preserving both additional-consent guards must be checked in GTM; website assets must match the successful Pages deployment.
