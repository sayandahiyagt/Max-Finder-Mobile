import Link from "next/link";
import { CommunityMap } from "../components/community-map";
import styles from "../components/explore-map.module.css";
import { ReunionsCarousel } from "../components/reunions-carousel";
import { readRecordId } from "../lib/form-data";

export default async function ExplorePage({ searchParams }: PageProps<"/">) {
  const { map } = await searchParams;
  return (
    <>
      <header className={styles.heading}>
        <h1>Explore</h1>
        <div className={styles.actions}>
          <Link className="action-link" href="/lost-pets/new">Report lost pet</Link>
          <Link className="action-link" href="/spottings/new">Report spotting</Link>
        </div>
      </header>
      <CommunityMap key={readRecordId(map)} returnKey={readRecordId(map)} />
      <ReunionsCarousel />
    </>
  );
}
