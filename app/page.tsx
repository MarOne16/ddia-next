import { HomeView } from "@/components/HomeView";
import { aiConfigured, getNav } from "@/lib/content";

export default function HomePage() {
  return <HomeView nav={getNav()} aiConfigured={aiConfigured()} />;
}
