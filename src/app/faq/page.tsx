import Link from "next/link";

export const metadata = { title: "FAQ" };

const questions = [
  [
    "My pet has gone missing - what can I do?",
    <>
      <Link href="/lost-pets/new">Create a lost-pet report</Link> with a clear photo, the last-seen time, and an approximate location.
      Visit local shelters and share the report with trusted neighbors.
    </>,
  ],
  [
    "I saw a lost pet somewhere - what should I do?",
    <>
      Report a spotting with the <Link href="/spottings/new">Report a Spotting form</Link>, including the time of the spotting,
      location, a photo, and any additional details that could help an owner recognize the pet.
    </>,
  ],
  [
    "I have information about a lost pet post - how do I contact the owner?",
    "If you have information that may help an owner find their lost pet, contact the owner via their report's chosen contact method. If they accept in-app messages, you can message them directly in Max Finder, where your messages will stay private.",
  ],
  [
    "I found a stray animal that isn't a pet - what are my options?",
    "Keep a safe distance and contact a local shelter or animal hospital. Never put yourself or the animal at risk.",
  ],
  [
    "How can I improve the chances of finding my pet?",
    "Use a recent photo, check your contact details, search at different times of day, and ask neighbors to watch for movement.",
  ],
] as const;

const atlantaShelters = [
  [
    "Fulton County Animal Services",
    "404-613-0358",
    "1251 Fulton Industrial Blvd NW, Atlanta, GA 30336",
    "https://fultoncountyga.gov/inside-fulton-county/fulton-county-departments/animal-services/adopt-or-foster",
  ],
  [
    "DeKalb County Animal Services",
    "404-294-2996",
    "3280 Chamblee Dunwoody Rd, Chamblee, GA 30341",
    "https://dekalbanimalservices.com/contact/",
  ],
  [
    "Atlanta Humane Society",
    "404-875-5331",
    "1551 Perry Boulevard NW, Atlanta, GA 30318",
    "https://atlantahumane.org/contact-us/",
  ],
];

export default function FAQPage() {
  return (
    <>
      <header className="page-heading">
        <h1>Frequently Asked Questions</h1>
      </header>
      <section className="faq-list" aria-label="Frequently asked questions">
        {questions.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </section>
      <section className="faq-guidance" aria-label="Community guidance">
        <article className="faq-panel">
          <h2>Report with care</h2>
          <p>Avoid publishing private residential details. Use an approximate location and report only what is safe to share.</p>
        </article>
        <article className="faq-panel">
          <h2>Community resources</h2>
          <p>MaxFinder is a community tool. Verify information before acting and use trusted local services for urgent animal care.</p>
        </article>
        <article className="faq-panel">
          <h2>Need urgent help?</h2>
          <p>Contact your local animal control, shelter, rescue, or veterinary hospital directly for time-sensitive situations.</p>
        </article>
      </section>
      <section className="faq-panel shelter-contacts" aria-labelledby="shelter-heading">
        <h2 id="shelter-heading">Local shelter contacts</h2>
        <p>Call ahead to confirm hours and intake policies. For stray animals, contact the county shelter serving the animal&apos;s location.</p>
        <ul>
          {atlantaShelters.map(([name, phone, address, website]) => (
            <li key={name}>
              <div>
                <h3>{name}</h3>
                <p>{address}</p>
              </div>
              <a href={`tel:${phone.replaceAll("-", "")}`}>{phone}</a>
              <a href={website} aria-label={`Visit ${name} website`}>Visit website</a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
