import { escapeHtml } from "./contact";

/** The email that tells a customer their design is finished. */
export function readyEmail({ customerName, designName, link }: { customerName: string; designName: string; link: string }) {
  const hello = customerName ? `Hello ${customerName},` : "Hello,";
  const news = `Your design “${designName}” is ready. You can look around it in 3D, walk through it, and ask your designer for changes.`;
  return {
    subject: "Your design is ready",
    text: `${hello}\n\n${news}\n\nOpen your design: ${link}\n\nPrism`,
    html: `
      <div style="background:#10251f;padding:32px 16px;font-family:Georgia,serif;color:#ffffff">
        <div style="max-width:520px;margin:0 auto">
          <p style="font-size:28px;margin:0 0 24px">Prism</p>
          <p style="font-size:17px;line-height:1.6">${escapeHtml(hello)}</p>
          <p style="font-size:17px;line-height:1.6">${escapeHtml(news)}</p>
          <p style="margin:32px 0"><a href="${escapeHtml(link)}" style="background:#f3b5a1;color:#233529;padding:14px 28px;border-radius:999px;text-decoration:none;font-size:17px">Open your design</a></p>
        </div>
      </div>
    `,
  };
}
