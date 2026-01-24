import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { NavHeader } from "@/components/NavHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Plus, Trash2, Copy, ExternalLink, Link2 } from "lucide-react";
import type { ShortUrl } from "@shared/schema";

const createShortUrlSchema = z.object({
  originalUrl: z.string().url("Please enter a valid URL"),
  shortCode: z.string().optional(),
  label: z.string().optional(),
});

type CreateShortUrlForm = z.infer<typeof createShortUrlSchema>;

export default function UrlShortener() {
  const { toast } = useToast();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const form = useForm<CreateShortUrlForm>({
    resolver: zodResolver(createShortUrlSchema),
    defaultValues: {
      originalUrl: "",
      shortCode: "",
      label: "",
    },
  });

  const { data: shortUrls = [], isLoading } = useQuery<ShortUrl[]>({
    queryKey: ["/api/short-urls"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateShortUrlForm) => {
      const response = await apiRequest("POST", "/api/short-urls", {
        originalUrl: data.originalUrl,
        shortCode: data.shortCode || undefined,
        label: data.label || undefined,
      });
      return response.json();
    },
    onSuccess: (data) => {
      const fullUrl = `${window.location.origin}/s/${data.shortCode}`;
      navigator.clipboard.writeText(fullUrl);
      toast({ 
        title: "Short URL created and copied!", 
        description: fullUrl,
        duration: 10000,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/short-urls"] });
      setCreateDialogOpen(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to create short URL.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/short-urls/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Short URL deleted", description: "The short URL has been removed." });
      queryClient.invalidateQueries({ queryKey: ["/api/short-urls"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to delete short URL.", variant: "destructive" });
    },
  });

  const getShortUrl = (code: string) => {
    return `${window.location.origin}/s/${code}`;
  };

  const copyToClipboard = (code: string) => {
    navigator.clipboard.writeText(getShortUrl(code));
    toast({ title: "Copied!", description: "Short URL copied to clipboard." });
  };

  const onSubmit = (data: CreateShortUrlForm) => {
    createMutation.mutate(data);
  };

  return (
    <div className="flex flex-col h-screen">
      <NavHeader />
      <div className="flex-1 overflow-auto p-4">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-2xl font-bold">URL Shortener</h1>
              <p className="text-muted-foreground">Create and manage short URLs for your campaigns</p>
            </div>
            <Dialog open={createDialogOpen} onOpenChange={(open) => {
              setCreateDialogOpen(open);
              if (!open) form.reset();
            }}>
              <DialogTrigger asChild>
                <Button className="gap-2" data-testid="button-create-short-url">
                  <Plus className="w-4 h-4" />
                  Create Short URL
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Short URL</DialogTitle>
                  <DialogDescription>
                    Create a shortened URL for easy sharing. Leave the custom code empty to auto-generate one.
                  </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
                    <FormField
                      control={form.control}
                      name="originalUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Original URL *</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="https://example.com/long-url-here"
                              {...field}
                              data-testid="input-original-url"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="shortCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Custom Code (optional)</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="my-custom-code"
                              {...field}
                              data-testid="input-custom-code"
                            />
                          </FormControl>
                          <FormDescription>
                            Leave blank to auto-generate a random code
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="label"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Label (optional)</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Spring Fundraiser Form"
                              {...field}
                              data-testid="input-label"
                            />
                          </FormControl>
                          <FormDescription>
                            A friendly name to help you remember what this link is for
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setCreateDialogOpen(false)}
                        data-testid="button-cancel-create"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={createMutation.isPending}
                        data-testid="button-confirm-create"
                      >
                        {createMutation.isPending ? "Creating..." : "Create"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Link2 className="w-5 h-5" />
                Short URLs
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8 text-muted-foreground" data-testid="text-loading">Loading...</div>
              ) : shortUrls.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground" data-testid="text-empty-state">
                  No short URLs created yet. Click "Create Short URL" to get started.
                </div>
              ) : (
                <Table data-testid="short-urls-table">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Label</TableHead>
                      <TableHead>Short URL</TableHead>
                      <TableHead>Original URL</TableHead>
                      <TableHead className="text-center">Clicks</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead className="text-center">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shortUrls.map((url) => (
                      <TableRow key={url.id} data-testid={`row-short-url-${url.id}`}>
                        <TableCell>
                          <span className="font-medium" data-testid={`text-label-${url.id}`}>{url.label || "-"}</span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <code className="text-sm bg-muted px-2 py-1 rounded" data-testid={`text-shortcode-${url.id}`}>
                              /s/{url.shortCode}
                            </code>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => copyToClipboard(url.shortCode)}
                              title="Copy to clipboard"
                              data-testid={`button-copy-${url.id}`}
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                            <a
                              href={getShortUrl(url.shortCode)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-muted-foreground hover:text-foreground"
                              data-testid={`link-open-${url.id}`}
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="max-w-xs truncate text-sm text-muted-foreground" title={url.originalUrl} data-testid={`text-original-url-${url.id}`}>
                            {url.originalUrl}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <span className="font-mono" data-testid={`text-clicks-${url.id}`}>{url.clickCount || 0}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground" data-testid={`text-created-${url.id}`}>
                            {url.createdAt ? new Date(url.createdAt).toLocaleDateString() : "-"}
                          </span>
                        </TableCell>
                        <TableCell className="text-center">
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="text-destructive"
                                data-testid={`button-delete-${url.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Short URL?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will permanently delete this short URL. Anyone using this link will no longer be redirected.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel data-testid={`button-cancel-delete-${url.id}`}>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => deleteMutation.mutate(url.id)}
                                  data-testid={`button-confirm-delete-${url.id}`}
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
