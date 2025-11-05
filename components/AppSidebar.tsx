"use client";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { LayoutDashboard, Users, FileText, LogOut } from "lucide-react";
import { useSession, signOut } from "next-auth/react";

export default function AppSidebar() {
  const session = useSession();
  const user = session.data?.user;
  const isLoading = session.status === "loading";

  return (
    <Sidebar>
      <SidebarHeader>
        <div className="flex items-center justify-center py-4">
          <span className="text-xl font-bold tracking-wide">Invoicing App</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>

                <Link href="/dashboard" className="flex items-center gap-2">
                  <LayoutDashboard size={18} />
                  <span>Dashboard</span>
                </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link href="/clients" className="flex items-center gap-2">
                    <Users size={18} />
                    <span>Clients</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link href="/invoices" className="flex items-center gap-2">
                    <FileText size={18} />
                  <span>Invoices</span>
                </Link>
              </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <div className="flex items-center justify-between py-2">
        {user?.name ? (
            <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center mr-2">
                <span className="text-sm font-semibold text-gray-700">
                    {user.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()}
                </span>
            </div>
        ) : (
            <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center mr-2">
                <span className="text-sm font-semibold text-gray-400">G</span>
            </div>
        )}
          <span className="font-medium text-sm">
            {isLoading ? "Loading..." : user?.name || "Guest"}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => signOut()}
            className="flex items-center gap-1"
          >
            <LogOut size={16} />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
};
