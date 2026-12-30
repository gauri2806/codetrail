
(() => {
  console.log("CodeTrail: Page interceptor initialized");

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  // Store request details when XHR is opened.
  XMLHttpRequest.prototype.open = function (method, url, ...args) {
    this._codetrailUrl = url.toString();
    return originalOpen.call(this, method, url, ...args);
  };

  // Inspect the request and response.
  XMLHttpRequest.prototype.send = function (body) {
    const url = this._codetrailUrl || "";

    const isSubmitRequest = url.includes(
      "/api/v1/plus/judge/submit"
    );

    const isResultRequest = url.includes(
      "/api/v2/plus/judge/check-submit"
    );

    let requestBody = null;

    if (isSubmitRequest && typeof body === "string") {
      try {
        requestBody = JSON.parse(body);
      } catch {
        console.warn("CodeTrail: Could not parse submission body");
      }
    }

    if (isSubmitRequest || isResultRequest) {
      this.addEventListener("load", () => {
        try {
          const result = JSON.parse(this.responseText);

          if (isSubmitRequest) {
            window.postMessage(
              {
                source: "CODETRAIL",
                type: "SUBMISSION_CREATED",
                payload: {
                  submissionId: result?.data?.submission_id,
                  code: requestBody?.usercode,
                  problemId: requestBody?.problem_id,
                  slug: requestBody?.slug,
                  language: requestBody?.language,
                  mode: requestBody?.mode,
                },
              },
              window.location.origin
            );
          }

          if (isResultRequest) {
            const submissionId = new URL(
              url,
              window.location.origin
            ).searchParams.get("submission_id");

            window.postMessage(
              {
                source: "CODETRAIL",
                type: "SUBMISSION_RESULT",
                payload: {
                  submissionId,
                  completed: result?.data?.completed,
                  status: result?.data?.status,
                  totalTestCases: result?.data?.total_test_cases,
                  passedTestCases: result?.data?.passed_test_cases,
                },
              },
              window.location.origin
            );
          }
        } catch (error) {
          console.warn("CodeTrail: Could not inspect XHR response", error);
        }
      });
    }

    return originalSend.call(this, body);
  };
})();
