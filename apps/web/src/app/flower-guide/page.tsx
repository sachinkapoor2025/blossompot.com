import { redirectInvalidUrlToHome } from "@/lib/redirect-invalid-url";

/** The flower guide hub is not a public page. Child guides keep their own URLs. */
export default function FlowerGuideHubPage() {
  redirectInvalidUrlToHome();
}
