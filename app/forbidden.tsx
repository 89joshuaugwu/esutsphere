import ResultPage from "@/components/layout/ResultPage";
export default function ForbiddenPage() {
  return <ResultPage code="403" title="Access restricted" text="Your account doesn’t have permission to open this page. If you think this is a mistake, contact the campus team." />;
}
