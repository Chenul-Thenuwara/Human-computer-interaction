"use client";

import { useEffect } from "react";
import Link from "next/link";
import { mainAction, otherAction, PageMessage } from "@/components/PageMessage";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <PageMessage title="Something broke" actions={<><button type="button" onClick={retry} className={mainAction}>Try again</button><Link href="/" className={otherAction}>Go to the home page</Link></>}>
      This page ran into a problem. A design you were changing is kept in this tab, so trying again brings it back.
    </PageMessage>
  );
}
