export const metadata = { title: "FAQ" };

const questions = [
  [
    "What should I do if my pet goes missing?",
    "Create a lost-pet report with a clear photo, the last-seen time and an approximate location. Visit local shelters and share the report with trusted neighbors.",
  ],
  [
    "How do I submit a spotting?",
    "Use Report spotting to publish an anonymous sighting. Include the time, map location, one image, and any details that could help an owner recognize the pet.",
  ],
  [
    "How do I contact a pet owner?",
    "Sign in and open an active lost-pet report to see the owner's chosen contact method. If they accept in-app messages, choose Message owner. Messages stay private between you and the owner.",
  ],
  [
    "What should I do if I find a stray animal?",
    "Keep a safe distance, provide water if appropriate, and contact a local shelter or animal hospital. Never put yourself or the animal at risk.",
  ],
  [
    "How can I improve the chances of finding my pet?",
    "Use a recent photo, check your contact details, search at different times of day, and ask neighbors to watch for movement.",
  ],
];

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
        <p className="eyebrow">Help center</p>
        <h1>Helpful answers</h1>
        <p>
          Practical guidance for reporting, spotting, and safely reuniting pets.
          Reporting, spotting, and owner contact are not available here yet.
        </p>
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
        <p className="eyebrow">Atlanta-area resources</p>
        <h2 id="shelter-heading">Local shelter contacts</h2>
        <p>Call ahead to confirm hours and intake policies. For stray animals, contact the county shelter serving the animal&apos;s location.</p>
        <ul>
          {atlantaShelters.map(([name, phone, address, website]) => (
            <li key={name}>
              <div>
                <h3>{name}</h3>
                <p>{address}</p>
                <a href={`tel:${phone.replaceAll("-", "")}`}>{phone}</a>
              </div>
              <a href={website} aria-label={`Visit ${name} website`}>Visit website</a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
