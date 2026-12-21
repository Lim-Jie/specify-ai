import { SOURCE_URL } from "@/app/_constants/app";
import { GUIDE_LINK } from "./guide-text";

type ServerSetupLinkProps = {
  children: React.ReactNode;
};

/** How to run a dashboard of your own. */
export function ServerSetupLink({ children }: ServerSetupLinkProps) {
  return (
    <a
      href={`${SOURCE_URL}#set-it-up`}
      target="_blank"
      rel="noreferrer"
      className={GUIDE_LINK}
    >
      {children}
    </a>
  );
}
