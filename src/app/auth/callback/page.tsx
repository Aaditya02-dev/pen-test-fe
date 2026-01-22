"use client";
import { useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";

function CallbackContent() {
  const params = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const code = params.get("code");

    if (code) {
      axios
        .post(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/oauth/exchange/`,
          { code },
          { withCredentials: true }
        )
        .then(() => {
          router.push("/dashboard");
        })
        .catch((err) => {
          console.error("OAuth exchange failed", err);
        });
    }
  }, []);

  return <div>Signing you in...</div>;
}

export default function CallbackPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CallbackContent />
    </Suspense>
  );
}