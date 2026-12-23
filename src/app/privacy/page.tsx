import type { Metadata } from "next";
import Link from "next/link";
import { PlainPage } from "@/components/PlainPage";

export const metadata: Metadata = { title: "Privacy", description: "What Prism keeps about you, who can see it, and how to have it removed." };

export default function PrivacyPage() {
  return (
    <PlainPage title="Privacy" intro="What we keep about you, who can see it, and how to have it removed.">
      <section>
        <h2>Without an account</h2>
        <p>You can look around and design without telling us who you are. Your design stays in your own browser, and is gone when you close the tab.</p>
      </section>
      <section>
        <h2>With an account</h2>
        <ul>
          <li>We keep your name, your email address, and your photo if you add one.</li>
          <li>We keep the designs you save. Only you and our admins can open them, unless you share them.</li>
          <li>We never see your password. Google Firebase looks after signing in.</li>
        </ul>
      </section>
      <section>
        <h2>When you ask for a designer</h2>
        <p>The designer you choose sees your name, your rooms, your notes, your budget, your photos of the room and the messages you exchange. Our admins can see them too, so they can help when something goes wrong.</p>
      </section>
      <section>
        <h2>When you share a design</h2>
        <p>A design in the gallery can be seen by everyone, and a private link by everyone who has it. Both show your name as the maker. Customer names and notes are never included. You can stop sharing whenever you like.</p>
      </section>
      <section>
        <h2>Plans and photos</h2>
        <p>A plan you import is read on your own device and never sent to us. Photos you attach to a request or a message are stored with it.</p>
      </section>
      <section>
        <h2>Emails and messages</h2>
        <p>We email you when something happens with your request. You can turn those emails off in Settings. When you write to us on the Contact page, we keep your message until it has been dealt with.</p>
      </section>
      <section>
        <h2>Counting visits</h2>
        <p>We use Google Analytics to see how many people visit and which pages they open. It is switched off for browsers that ask not to be tracked.</p>
      </section>
      <section>
        <h2>Where it is kept</h2>
        <p>Your information is stored with Google Firebase. We don&apos;t sell it, and we show no advertising.</p>
      </section>
      <section>
        <h2>Having it removed</h2>
        <p>Open Settings and choose <strong className="font-medium text-white">Delete my account</strong>. That removes your profile, your designs and your requests for good. For anything else, <Link href="/contact">write to us</Link>.</p>
      </section>
    </PlainPage>
  );
}
