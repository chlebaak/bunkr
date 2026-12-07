"use client";

import {
  AppRouterProvider,
  useAppRouter,
  type AppPath,
} from "@/context/router";
import { FlatStoreProvider } from "@/context/flat-store";
import { BottomNav } from "@/components/bottom-nav";
import { HomeView } from "@/components/views/home-view";
import { TasksView } from "@/components/views/tasks-view";
import { TasksPlanView } from "@/components/views/tasks-plan-view";
import { TasksPointsView } from "@/components/views/tasks-points-view";
import { ShoppingView } from "@/components/views/shopping-view";
import { FinanceView } from "@/components/views/finance-view";
import { MoreView } from "@/components/views/more-view";
import { RulesView } from "@/components/views/rules-view";
import { MembersView } from "@/components/views/members-view";
import { ProfileView } from "@/components/views/profile-view";
import { FlatSettingsView } from "@/components/views/flat-settings-view";
import type { InitialFlatData } from "@/lib/auth";

interface AppShellProps {
  initialData: InitialFlatData;
  initialPath: AppPath;
  initialSearch: string;
}

/**
 * Hlavní klientská skořápka přihlášené aplikace.
 * Drží sdílený stav bytu i spodní navigaci a přepíná jednotlivé obrazovky okamžitě bez čekání na server.
 */
export function AppShell({
  initialData,
  initialPath,
  initialSearch,
}: AppShellProps) {
  return (
    <AppRouterProvider initialPath={initialPath} initialSearch={initialSearch}>
      <FlatStoreProvider initialData={initialData}>
        <div className="min-h-dvh pb-24">
          <ActiveView />
          <BottomNav />
        </div>
      </FlatStoreProvider>
    </AppRouterProvider>
  );
}

/**
 * Vykreslí obrazovku odpovídající aktuální cestě s jemným vstupním přechodem.
 */
function ActiveView() {
  const { pathname } = useAppRouter();

  const screen = (() => {
    switch (pathname) {
      case "/":
        return <HomeView />;
      case "/tasks":
        return <TasksView />;
      case "/tasks/plan":
        return <TasksPlanView />;
      case "/tasks/points":
        return <TasksPointsView />;
      case "/shopping":
        return <ShoppingView />;
      case "/finance":
        return <FinanceView />;
      case "/more":
        return <MoreView />;
      case "/more/rules":
        return <RulesView />;
      case "/more/members":
        return <MembersView />;
      case "/more/profile":
        return <ProfileView />;
      case "/more/flat":
        return <FlatSettingsView />;
    }
  })();

  return (
    <div key={pathname} className="animate-page-enter">
      {screen}
    </div>
  );
}
