import Link from "next/link";
import { PhotoFrame } from "../../components/photo-frame";
import { getAccount } from "../../lib/account";
import { lostReportPhotoView } from "../../lib/lost-report-photo-view";
import { DisplayNameForm } from "./display-name-form";

export const metadata = { title: "Account" };

export default async function AccountPage() {
  const account = await getAccount();
  const firstPhotoId = account?.lostReports.find(report => report.photoPath)?.id;
  return (
    <section className="form-page">
      <h1>Account</h1>
      {account ? (
        <>
          <DisplayNameForm displayName={account.displayName ?? ""} />
          <section className="account-reports" aria-labelledby="account-reports-heading">
            <h2 id="account-reports-heading">Your lost pet reports</h2>
            {account.lostReports.length ? (
              <ul className="report-list">
                {account.lostReports.map(report => {
                  const details = (
                    <>
                      <PhotoFrame
                        {...(report.photoPath ? lostReportPhotoView(report) : { src: null })}
                        eager={report.id === firstPhotoId}
                      />
                      <span className="report-card-details">
                        <strong>{report.petName}</strong>
                        <span>{report.status.toLowerCase()}</span>
                      </span>
                    </>
                  );
                  return (
                    <li key={report.id}>
                      {report.status === "REMOVED" ? (
                        <div className="report-card">{details}</div>
                      ) : (
                        <Link className="report-card" href={`/lost-pets/reports/${report.id}/edit`}>
                          {details}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p>No lost pet reports yet. <Link href="/lost-pets/new">Report a lost pet</Link></p>
            )}
          </section>
        </>
      ) : (
        <p className="form-error" role="alert">Could not load your account. Reload to try again.</p>
      )}
    </section>
  );
}
