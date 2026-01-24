import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, Pencil, Trash2, Search, X } from "lucide-react";
import { EntityFormDialog } from "@/components/pipeline/EntityFormDialog";
import { DeleteConfirmDialog } from "@/components/pipeline/DeleteConfirmDialog";
import { NavHeader } from "@/components/NavHeader";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface Organization {
  id: string;
  name: string;
  type: string | null;
  city: string | null;
  state: string | null;
  phone: string | null;
  email: string | null;
  isActive: boolean;
}

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  organizationId: string | null;
  role: string | null;
  leadStatus: string | null;
  isActive: boolean;
  salespersonId: string | null;
}

interface Campaign {
  id: string;
  name: string;
  organizationId: string | null;
  status: string | null;
  salespersonId: string | null;
  startDate: string | null;
  endDate: string | null;
  isActive: boolean;
}

interface Salesperson {
  id: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
}

export default function EditTables() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("contacts");
  const [searchQuery, setSearchQuery] = useState("");
  
  const [formDialog, setFormDialog] = useState<{
    open: boolean;
    entityType: "contact" | "campaign" | "organization";
    entityId: string | null;
  }>({ open: false, entityType: "campaign", entityId: null });

  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean;
    entityType: "contact" | "campaign" | "organization";
    entityId: string | null;
    entityName: string;
  }>({ open: false, entityType: "campaign", entityId: null, entityName: "" });

  const { data: organizations = [], isLoading: orgsLoading } = useQuery<Organization[]>({
    queryKey: ["/api/organizations"],
  });

  const { data: contacts = [], isLoading: contactsLoading } = useQuery<Contact[]>({
    queryKey: ["/api/contacts"],
  });

  const { data: campaigns = [], isLoading: campaignsLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns"],
  });

  const { data: salespeople = [] } = useQuery<Salesperson[]>({
    queryKey: ["/api/salespeople"],
  });

  const updateMutation = useMutation({
    mutationFn: async ({ entityType, entityId, data }: { entityType: string; entityId: string; data: any }) => {
      const response = await apiRequest("PUT", `/api/${entityType}s/${entityId}`, data);
      return response.json();
    },
    onSuccess: (_, variables) => {
      toast({ title: "Updated", description: "Record updated successfully." });
      queryClient.invalidateQueries({ queryKey: [`/api/${variables.entityType}s`] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update record.", variant: "destructive" });
    },
  });

  const handleToggleActive = (entityType: "organization" | "contact" | "campaign", entityId: string, currentValue: boolean) => {
    updateMutation.mutate({
      entityType,
      entityId,
      data: { isActive: !currentValue },
    });
  };

  const handleSalespersonChange = (entityType: "contact" | "campaign", entityId: string, salespersonId: string | null) => {
    updateMutation.mutate({
      entityType,
      entityId,
      data: { salespersonId: salespersonId === "none" ? null : salespersonId },
    });
  };

  const openCreateDialog = (entityType: "contact" | "campaign" | "organization") => {
    setFormDialog({ open: true, entityType, entityId: null });
  };

  const openEditDialog = (entityType: "contact" | "campaign" | "organization", entityId: string) => {
    setFormDialog({ open: true, entityType, entityId });
  };

  const openDeleteDialog = (entityType: "contact" | "campaign" | "organization", entityId: string, entityName: string) => {
    setDeleteDialog({ open: true, entityType, entityId, entityName });
  };

  const getOrganizationName = (orgId: string | null) => {
    if (!orgId) return "-";
    const org = organizations.find((o) => o.id === orgId);
    return org?.name || "-";
  };

  const getSalespersonName = (spId: string | null) => {
    if (!spId) return null;
    const sp = salespeople.find((s) => s.id === spId);
    return sp ? `${sp.firstName} ${sp.lastName}` : null;
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString();
  };

  // Filter campaigns based on search query
  const filteredCampaigns = useMemo(() => {
    if (!searchQuery.trim()) return campaigns;
    const query = searchQuery.toLowerCase();
    return campaigns.filter((campaign) => {
      const orgName = getOrganizationName(campaign.organizationId).toLowerCase();
      const spName = (getSalespersonName(campaign.salespersonId) || "").toLowerCase();
      return (
        campaign.name.toLowerCase().includes(query) ||
        orgName.includes(query) ||
        (campaign.status || "").toLowerCase().includes(query) ||
        spName.includes(query)
      );
    });
  }, [campaigns, searchQuery, organizations, salespeople]);

  // Filter organizations based on search query
  const filteredOrganizations = useMemo(() => {
    if (!searchQuery.trim()) return organizations;
    const query = searchQuery.toLowerCase();
    return organizations.filter((org) => {
      return (
        org.name.toLowerCase().includes(query) ||
        (org.type || "").toLowerCase().includes(query) ||
        (org.city || "").toLowerCase().includes(query) ||
        (org.state || "").toLowerCase().includes(query) ||
        (org.phone || "").toLowerCase().includes(query) ||
        (org.email || "").toLowerCase().includes(query)
      );
    });
  }, [organizations, searchQuery]);

  // Filter and sort contacts - default sort by lastName, firstName
  const filteredContacts = useMemo(() => {
    const query = searchQuery.toLowerCase();
    const filtered = !searchQuery.trim() ? contacts : contacts.filter((contact) => {
      const fullName = `${contact.lastName} ${contact.firstName}`.toLowerCase();
      const orgName = getOrganizationName(contact.organizationId).toLowerCase();
      const spName = (getSalespersonName(contact.salespersonId) || "").toLowerCase();
      return (
        fullName.includes(query) ||
        contact.email.toLowerCase().includes(query) ||
        (contact.phone || "").toLowerCase().includes(query) ||
        orgName.includes(query) ||
        (contact.role || "").toLowerCase().includes(query) ||
        (contact.leadStatus || "").toLowerCase().includes(query) ||
        spName.includes(query)
      );
    });
    // Sort by lastName, then firstName
    return [...filtered].sort((a, b) => {
      const lastNameCompare = a.lastName.localeCompare(b.lastName);
      if (lastNameCompare !== 0) return lastNameCompare;
      return a.firstName.localeCompare(b.firstName);
    });
  }, [contacts, searchQuery, organizations, salespeople]);

  // Clear search when switching tabs
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setSearchQuery("");
  };

  return (
    <div className="min-h-screen bg-background animate-fade-in">
      <NavHeader />
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>Edit Tables</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={handleTabChange} data-testid="edit-tables-tabs">
              <TabsList data-testid="tabs-list">
                <TabsTrigger value="contacts" data-testid="tab-contacts">Contacts</TabsTrigger>
                <TabsTrigger value="organizations" data-testid="tab-organizations">Organizations</TabsTrigger>
                <TabsTrigger value="campaigns" data-testid="tab-campaigns">Campaigns</TabsTrigger>
              </TabsList>

              <TabsContent value="campaigns" className="animate-fade-in" data-testid="tabcontent-campaigns">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search campaigns by name, organization, status, salesperson..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className={searchQuery ? "pl-9 pr-8" : "pl-9"}
                      data-testid="input-search-campaigns"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        onClick={() => setSearchQuery("")}
                        data-testid="button-clear-search-campaigns"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <Button onClick={() => openCreateDialog("campaign")} data-testid="button-add-campaign">
                    <Plus className="h-4 w-4 mr-2" />
                    Add New
                  </Button>
                </div>
                {campaignsLoading ? (
                  <div className="text-center py-8">Loading...</div>
                ) : (
                  <Table data-testid="table-campaigns">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Organization</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Salesperson</TableHead>
                        <TableHead>Start Date</TableHead>
                        <TableHead>End Date</TableHead>
                        <TableHead>Active</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCampaigns.map((campaign) => (
                        <TableRow key={campaign.id} data-testid={`row-campaign-${campaign.id}`}>
                          <TableCell data-testid={`text-campaign-name-${campaign.id}`}>{campaign.name}</TableCell>
                          <TableCell>{getOrganizationName(campaign.organizationId)}</TableCell>
                          <TableCell>{campaign.status || "-"}</TableCell>
                          <TableCell>
                            <Select
                              value={campaign.salespersonId || "none"}
                              onValueChange={(value) => handleSalespersonChange("campaign", campaign.id, value)}
                              data-testid={`select-salesperson-campaign-${campaign.id}`}
                            >
                              <SelectTrigger className="w-[180px]" data-testid={`select-trigger-salesperson-campaign-${campaign.id}`}>
                                <SelectValue placeholder="Select salesperson" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">None</SelectItem>
                                {salespeople.filter(sp => sp.isActive).map((sp) => (
                                  <SelectItem key={sp.id} value={sp.id}>
                                    {sp.firstName} {sp.lastName}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>{formatDate(campaign.startDate)}</TableCell>
                          <TableCell>{formatDate(campaign.endDate)}</TableCell>
                          <TableCell>
                            <Switch
                              checked={campaign.isActive}
                              onCheckedChange={() => handleToggleActive("campaign", campaign.id, campaign.isActive)}
                              data-testid={`switch-active-campaign-${campaign.id}`}
                            />
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => openEditDialog("campaign", campaign.id)}
                                data-testid={`button-edit-campaign-${campaign.id}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => openDeleteDialog("campaign", campaign.id, campaign.name)}
                                data-testid={`button-delete-campaign-${campaign.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {filteredCampaigns.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center py-8">
                            {searchQuery ? `No campaigns matching "${searchQuery}"` : "No campaigns found."}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </TabsContent>

              <TabsContent value="organizations" className="animate-fade-in" data-testid="tabcontent-organizations">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search organizations by name, type, city, state, phone, email..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className={searchQuery ? "pl-9 pr-8" : "pl-9"}
                      data-testid="input-search-organizations"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        onClick={() => setSearchQuery("")}
                        data-testid="button-clear-search-organizations"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <Button onClick={() => openCreateDialog("organization")} data-testid="button-add-organization">
                    <Plus className="h-4 w-4 mr-2" />
                    Add New
                  </Button>
                </div>
                {orgsLoading ? (
                  <div className="text-center py-8">Loading...</div>
                ) : (
                  <Table data-testid="table-organizations">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>City</TableHead>
                        <TableHead>State</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Active</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredOrganizations.map((org) => (
                        <TableRow key={org.id} data-testid={`row-organization-${org.id}`}>
                          <TableCell data-testid={`text-organization-name-${org.id}`}>{org.name}</TableCell>
                          <TableCell>{org.type || "-"}</TableCell>
                          <TableCell>{org.city || "-"}</TableCell>
                          <TableCell>{org.state || "-"}</TableCell>
                          <TableCell>{org.phone || "-"}</TableCell>
                          <TableCell>{org.email || "-"}</TableCell>
                          <TableCell>
                            <Switch
                              checked={org.isActive}
                              onCheckedChange={() => handleToggleActive("organization", org.id, org.isActive)}
                              data-testid={`switch-active-organization-${org.id}`}
                            />
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => openEditDialog("organization", org.id)}
                                data-testid={`button-edit-organization-${org.id}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => openDeleteDialog("organization", org.id, org.name)}
                                data-testid={`button-delete-organization-${org.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {filteredOrganizations.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center py-8">
                            {searchQuery ? `No organizations matching "${searchQuery}"` : "No organizations found."}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </TabsContent>

              <TabsContent value="contacts" className="animate-fade-in" data-testid="tabcontent-contacts">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search contacts by name, email, phone, organization, role..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className={searchQuery ? "pl-9 pr-8" : "pl-9"}
                      data-testid="input-search-contacts"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        onClick={() => setSearchQuery("")}
                        data-testid="button-clear-search-contacts"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <Button onClick={() => openCreateDialog("contact")} data-testid="button-add-contact">
                    <Plus className="h-4 w-4 mr-2" />
                    Add New
                  </Button>
                </div>
                {contactsLoading ? (
                  <div className="text-center py-8">Loading...</div>
                ) : (
                  <Table data-testid="table-contacts">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Organization</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Lead Status</TableHead>
                        <TableHead>Salesperson</TableHead>
                        <TableHead>Active</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredContacts.map((contact) => (
                        <TableRow key={contact.id} data-testid={`row-contact-${contact.id}`}>
                          <TableCell data-testid={`text-contact-name-${contact.id}`}>
                            {contact.lastName}, {contact.firstName}
                          </TableCell>
                          <TableCell>{contact.email}</TableCell>
                          <TableCell>{contact.phone || "-"}</TableCell>
                          <TableCell>{getOrganizationName(contact.organizationId)}</TableCell>
                          <TableCell>{contact.role || "-"}</TableCell>
                          <TableCell>{contact.leadStatus || "-"}</TableCell>
                          <TableCell>
                            <Select
                              value={contact.salespersonId || "none"}
                              onValueChange={(value) => handleSalespersonChange("contact", contact.id, value)}
                              data-testid={`select-salesperson-contact-${contact.id}`}
                            >
                              <SelectTrigger className="w-[180px]" data-testid={`select-trigger-salesperson-contact-${contact.id}`}>
                                <SelectValue placeholder="Select salesperson" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">None</SelectItem>
                                {salespeople.filter(sp => sp.isActive).map((sp) => (
                                  <SelectItem key={sp.id} value={sp.id}>
                                    {sp.firstName} {sp.lastName}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={contact.isActive}
                              onCheckedChange={() => handleToggleActive("contact", contact.id, contact.isActive)}
                              data-testid={`switch-active-contact-${contact.id}`}
                            />
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => openEditDialog("contact", contact.id)}
                                data-testid={`button-edit-contact-${contact.id}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => openDeleteDialog("contact", contact.id, `${contact.lastName}, ${contact.firstName}`)}
                                data-testid={`button-delete-contact-${contact.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {filteredContacts.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={9} className="text-center py-8">
                            {searchQuery ? `No contacts matching "${searchQuery}"` : "No contacts found."}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <EntityFormDialog
        entityType={formDialog.entityType}
        entityId={formDialog.entityId}
        open={formDialog.open}
        onClose={() => setFormDialog({ ...formDialog, open: false })}
      />

      <DeleteConfirmDialog
        entityType={deleteDialog.entityType}
        entityId={deleteDialog.entityId}
        entityName={deleteDialog.entityName}
        open={deleteDialog.open}
        onClose={() => setDeleteDialog({ ...deleteDialog, open: false })}
      />
    </div>
  );
}
