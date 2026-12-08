import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// One address per page in every language (the language is a setting, not part of the address),
// so each page names itself as English and x-default. index.html has the same two links for the
// home page; this keeps them on the page you are on.
const HREFLANGS = ["en", "x-default"];

export function HreflangLinks() {
  const { pathname } = useLocation();
  useEffect(() => {
    const href = window.location.origin + pathname;
    for (const lang of HREFLANGS) {
      let link = document.head.querySelector(`link[rel="alternate"][hreflang="${lang}"]`);
      if (!link) {
        link = document.createElement("link");
        link.rel = "alternate";
        link.hreflang = lang;
        document.head.appendChild(link);
      }
      link.href = href;
    }
  }, [pathname]);
  return null;
}
