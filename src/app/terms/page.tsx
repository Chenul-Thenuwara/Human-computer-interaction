import type { Metadata } from "next";
import Link from "next/link";
import { PlainPage } from "@/components/PlainPage";

export const metadata: Metadata = { title: "Terms", description: "What you can expect from Prism, and what we ask of you." };

export default function TermsPage() {
  return (
    <PlainPage title="Terms" intro="What you can expect from Prism, and what we ask of you.">
      <section>
        <h2>What Prism is for</h2>
        <p>Prism helps you plan and picture a home. It doesn&apos;t sell furniture, and it doesn&apos;t replace an architect or a builder.</p>
      </section>
      <section>
        <h2>Before you build or buy</h2>
        <ul>
          <li>Measure your rooms again before you order anything. Imported plans can be slightly off.</li>
          <li>Prism doesn&apos;t check whether walls, stairs or roofs are strong enough, or allowed where you live. Ask a professional.</li>
          <li>Costs are rough estimates from typical prices. They are not offers.</li>
        </ul>
      </section>
      <section>
        <h2>Your designs</h2>
        <p>Your designs are yours. When you share one, you let us show it in the gallery or behind its private link until you stop sharing it. The 3D models belong to their makers, who are named on the <Link href="/credits">Credits</Link> page.</p>
      </section>
      <section>
        <h2>Working with a designer</h2>
        <p>You and your designer agree on what will be made, and on any payment, between yourselves. You can cancel a request until the design is ready.</p>
      </section>
      <section>
        <h2>Fair use</h2>
        <ul>
          <li>Be polite in messages, and only upload what you are allowed to use.</li>
          <li>We may close accounts that are used to harm others or the site.</li>
        </ul>
      </section>
      <section>
        <h2>Questions</h2>
        <p><Link href="/contact">Write to us</Link>. How we handle your information is on the <Link href="/privacy">Privacy</Link> page.</p>
      </section>
    </PlainPage>
  );
}
