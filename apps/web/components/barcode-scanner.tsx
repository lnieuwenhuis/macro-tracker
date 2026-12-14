"use client";

import { useEffect, useRef, useState } from "react";

import { lookupBarcode, type OpenFoodFactsProduct } from "@/lib/openfoodfacts";
import styles from "./capture.module.css";
import { CloseButton } from "./close-button";
import { ModalSurface } from "./modal-surface";
import { OverlayPortal } from "./overlay-portal";

type ScannerStatus = "loading" | "scanning" | "looking-up" | "error" | "auth-error";

type BarcodeScannerProps = {
  onScan: (product: OpenFoodFactsProduct) => void;
  onNotFound: (barcode: string) => void;
  onClose: () => void;
};

const LOOKUP_UNAVAILABLE_MESSAGE =
  "Could not reach the product database. Check your connection and try again.";

// UI-07: expired sessions / onboarding gates recover via sign-in, not a connectivity retry.
const LOOKUP_AUTH_MESSAGE =
  "Your session expired or needs onboarding. Sign in again, then retry — your scanned code is kept.";

export function BarcodeScanner({
  onScan,
  onNotFound,
  onClose,
}: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  // Keep stable references to callbacks so the effect doesn't re-run
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const onNotFoundRef = useRef(onNotFound);
  onNotFoundRef.current = onNotFound;

  const [manual, setManual] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [status, setStatus] = useState<ScannerStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Kept so an auth failure can retry the same code without rescanning.
  const [failedBarcode, setFailedBarcode] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    // Set on setup as well as cleared on cleanup: React StrictMode runs
    // setup → cleanup → setup in development, so retries must be re-enabled.
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  function failLookup() {
    setFailedBarcode(null);
    setStatus("error");
    setErrorMessage(LOOKUP_UNAVAILABLE_MESSAGE);
  }

  function failAuth(barcode: string) {
    setFailedBarcode(barcode);
    setStatus("auth-error");
    setErrorMessage(LOOKUP_AUTH_MESSAGE);
  }

  async function submitBarcode(barcode: string | null) {
    if (!barcode) {
      return;
    }
    setStatus("looking-up");
    setErrorMessage(null);
    try {
      const lookupResult = await lookupBarcode(barcode);
      if (!mountedRef.current) {
        return;
      }
      if (lookupResult.found) {
        onScanRef.current(lookupResult.product);
      } else if (lookupResult.reason === "auth") {
        failAuth(barcode);
      } else if (lookupResult.reason === "unavailable") {
        failLookup();
      } else {
        onNotFoundRef.current(lookupResult.barcode);
      }
    } catch {
      if (mountedRef.current) {
        failLookup();
      }
    }
  }

  useEffect(() => {
    if (manual) return;

    let cancelled = false;
    let isProcessing = false;
    let stream: MediaStream | null = null;
    let controls: { stop: () => void } | null = null;
    let scanningStopped = false;
    let controlsStopped = false;
    let streamStopped = false;
    const lookupController = new AbortController();

    function stopStream() {
      if (!stream || streamStopped) return;
      streamStopped = true;
      stream.getTracks().forEach((track) => track.stop());
      if (videoRef.current?.srcObject === stream) {
        videoRef.current.srcObject = null;
      }
    }

    function stopScanning() {
      scanningStopped = true;
      if (controls && !controlsStopped) {
        controlsStopped = true;
        controls.stop();
      }
      stopStream();
    }

    async function startScanner() {
      try {
        const [{ BrowserMultiFormatReader }, { DecodeHintType }] =
          await Promise.all([
            import("@zxing/browser"),
            import("@zxing/library"),
          ]);

        if (cancelled || !videoRef.current) return;

        // TRY_HARDER makes ZXing rotate/invert each frame, so barcodes are detected in any orientation.
        const hints = new Map();
        hints.set(DecodeHintType.TRY_HARDER, true);

        const reader = new BrowserMultiFormatReader(hints, {
          delayBetweenScanAttempts: 80,
        });

        if (!navigator.mediaDevices?.getUserMedia) {
          setStatus("error");
          setErrorMessage("Camera access is unavailable in this browser. You can enter the barcode below.");
          return;
        }

        // Acquire the stream ourselves: ZXing 0.1.x globally retains streams created through decodeFromConstraints.
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) {
          stopStream();
          return;
        }

        const startedControls = await reader.decodeFromStream(
          stream,
          videoRef.current,
          async (result, _error, frameControls) => {
            if (!result || isProcessing || cancelled) return;

            isProcessing = true;
            const barcode = result.getText();

            // Stop scanning immediately so we don't fire again while awaiting
            controls ??= frameControls;
            stopScanning();
            setStatus("looking-up");

            try {
              const lookupResult = await lookupBarcode(
                barcode,
                lookupController.signal,
              );
              if (cancelled) return;

              if (lookupResult.found) {
                onScanRef.current(lookupResult.product);
              } else if (lookupResult.reason === "auth") {
                // Session/onboarding failure: keep the code and offer sign-in recovery.
                failAuth(barcode);
              } else if (lookupResult.reason === "unavailable") {
                // Not a catalogue miss: the lookup failed, so don't send the user to re-enter a product that may exist.
                failLookup();
              } else {
                onNotFoundRef.current(lookupResult.barcode);
              }
            } catch {
              if (!cancelled) {
                failLookup();
              }
            }
          },
        );

        controls ??= startedControls;
        if (cancelled || scanningStopped) {
          stopScanning();
          return;
        }
        setStatus("scanning");
      } catch (err) {
        stopScanning();
        if (cancelled) return;
        setStatus("error");
        const message =
          err instanceof Error ? err.message : "Failed to start camera.";

        if (/permission|notallowed|denied/i.test(message)) {
          setErrorMessage(
            "Camera access was denied. Please allow camera access in your browser settings and try again.",
          );
        } else {
          setErrorMessage(message);
        }
      }
    }

    startScanner();

    return () => {
      cancelled = true;
      lookupController.abort();
      stopScanning();
    };
  }, [manual]);

  const validCode = /^[0-9]{4,20}$/.test(manualCode);
  const busy = status === "looking-up";
  const showCamera = !manual && (status === "loading" || status === "scanning");

  function switchInput() {
    setManual(!manual);
    setStatus("loading");
    setErrorMessage(null);
  }

  return (
    <OverlayPortal>
      <div className={styles.backdrop} aria-hidden="true" onClick={onClose} />
      <ModalSurface
        ariaLabel="Barcode scanner"
        onClose={onClose}
        className={styles.panel}
      >
        <div className={styles.heading}>
          <h2>Barcode scanner</h2>
          <CloseButton onClick={onClose} label="Close scanner" />
        </div>

        <div className="space-y-4">
          {showCamera && (
            <div className="relative grid h-[clamp(128px,38dvh,340px)] place-items-center overflow-hidden rounded-lg bg-black">
              <video
                ref={videoRef}
                className="absolute inset-0 h-full w-full object-cover"
                autoPlay
                playsInline
                muted
              />
              <div
                aria-hidden="true"
                className="relative h-1/2 w-4/5 text-white shadow-[0_0_0_999px_rgba(0,0,0,0.6)]"
              >
                <span className="absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2" />
                <span className="absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2" />
                <span className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2" />
                <span className="absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2" />
                {status === "scanning" && (
                  <span className="scan-line absolute inset-x-1 top-1/2 h-0.5 bg-[#ff6044] motion-reduce:animate-none" />
                )}
              </div>
            </div>
          )}

          <div role="status" aria-live="polite" className="text-center text-sm text-[var(--color-muted)]">
            {showCamera && (status === "loading" ? "Starting camera…" : "Point the barcode at the frame")}
            {busy && "Looking up product…"}
            {errorMessage && <p className="text-[var(--color-danger)]">{errorMessage}</p>}
          </div>

          {status === "auth-error" ? (
            <div className="grid grid-cols-2 gap-2">
              <a href="/login" className={`${styles.primary} grid min-h-11 place-items-center`}>
                Sign in
              </a>
              <button
                type="button"
                onClick={() => void submitBarcode(failedBarcode)}
                className={styles.secondary}
              >
                Retry
              </button>
            </div>
          ) : !busy && (
            <>
              {manual && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (validCode) void submitBarcode(manualCode);
                  }}
                  className="space-y-3"
                >
                  <label className="block">
                    <span className={styles.kicker}>Barcode number</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={manualCode}
                      onChange={(event) => setManualCode(event.target.value.replace(/\s/g, ""))}
                      className={`${styles.field} mt-1 font-mono`}
                      aria-describedby="barcode-format"
                    />
                  </label>
                  <p id="barcode-format" className="text-sm text-[var(--color-muted)]">
                    Enter 4 to 20 digits, including any leading zeros.
                  </p>
                  <button
                    className={styles.primary}
                    type="submit"
                    disabled={!validCode}
                  >
                    Look up product
                  </button>
                </form>
              )}
              <button type="button" className={styles.secondary} onClick={switchInput}>
                {manual ? "Use camera" : "Enter barcode manually"}
              </button>
            </>
          )}

          {(status === "error" || status === "auth-error") && (
            <button type="button" onClick={onClose} className={styles.secondary}>
              Go back
            </button>
          )}
        </div>
      </ModalSurface>
    </OverlayPortal>
  );
}
