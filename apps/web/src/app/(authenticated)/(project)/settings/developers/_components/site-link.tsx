import { GUIDE_LINK } from "./guide-text";

type SiteLinkProps = {
  url: string;
};

/** The address of a site to open, in full. */
export function SiteLink({ url }: SiteLinkProps) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={`break-words ${GUIDE_LINK}`}
    >
      {url}
    </a>
  );
}
