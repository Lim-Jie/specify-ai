import type { ApplicationConfig } from "@angular/core";
import { provideRouter } from "@angular/router";
import { provideSpecify } from "@workspace/widget-angular";
import { routes } from "./app.routes";

const projectId = process.env.NEXT_PUBLIC_SPECIFY_API_KEY;
const apiOrigin = process.env.NEXT_PUBLIC_SPECIFY_API_ORIGIN;

if (projectId === "" || apiOrigin === "") {
  throw new Error(
    "Set NEXT_PUBLIC_SPECIFY_API_KEY to a Project ID and NEXT_PUBLIC_SPECIFY_API_ORIGIN to the dashboard, in examples/angular/.env.local or the environment.",
  );
}

// Read at each submission, so a theme switched after init is the one reported.
// The end-to-end suite flips the `dark` class to prove the value is fresh.
function readCustomMetadata() {
  return {
    app: "angular",
    colorScheme: document.documentElement.classList.contains("dark")
      ? "dark"
      : "light",
  };
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideSpecify({
      projectId,
      apiOrigin,
      customMetadata: readCustomMetadata,
    }),
  ],
};
