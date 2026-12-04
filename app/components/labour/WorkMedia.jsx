"use client";

import { useEffect, useState } from "react";
import PortfolioManager from "./PortfolioManager";
import DocumentsManager from "./DocumentsManager";

export default function WorkMedia() {
  const [workerId, setWorkerId] = useState("");
  useEffect(() => {
    fetch("/api/labour/me").then((r) => r.json()).then((d) => setWorkerId(d.account?._id || "")).catch(() => {});
  }, []);
  return (
    <div className="space-y-5">
      <PortfolioManager />
      {workerId && <DocumentsManager workerId={workerId} />}
    </div>
  );
}
