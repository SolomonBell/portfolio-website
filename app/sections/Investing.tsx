// Server half of the Investing section. It runs only on the server
// (at build time, then again whenever the page is regenerated: daily via
// `revalidate` in app/page.tsx and the cron route
// app/api/revalidate-investing). It decides what to show and passes the
// client component nothing but an `InvestingView`: a mode plus, for real
// data, a sanitized percentages-only snapshot. The private ledger,
// dollar values and API key stay on the server.

import { getInvestingView } from "../lib/investing-view";
import InvestingClient from "./InvestingClient";

export default async function Investing() {
  const view = await getInvestingView();
  return <InvestingClient view={view} />;
}
