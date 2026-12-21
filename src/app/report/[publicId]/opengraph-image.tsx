import {
  createReportSocialImage,
  reportSocialImageAlt,
  reportSocialImageContentType,
  reportSocialImageSize,
} from "@/features/reports/services/report-social-image";

export const alt = reportSocialImageAlt;
export const size = reportSocialImageSize;
export const contentType = reportSocialImageContentType;

export default function OpenGraphImage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  return createReportSocialImage(params);
}
