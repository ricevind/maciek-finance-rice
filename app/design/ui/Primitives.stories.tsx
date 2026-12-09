import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "./badge.tsx";
import { Button } from "./button.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card.tsx";
import { Input } from "./input.tsx";
import { Label } from "./label.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./table.tsx";

const meta: Meta = { title: "Design/Primitives" };
export default meta;

type Story = StoryObj;

export const Buttons: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Button>Default</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="destructive">Delete</Button>
      <Button variant="link">Link</Button>
    </div>
  ),
};

export const FormField: Story = {
  render: () => (
    <div className="grid max-w-xs gap-2">
      <Label htmlFor="amount">Amount</Label>
      <Input id="amount" inputMode="decimal" placeholder="0,00 zł" />
    </div>
  ),
};

export const TransactionsTable: Story = {
  render: () => (
    <Card>
      <CardHeader>
        <CardTitle>Recent transactions</CardTitle>
        <CardDescription>Last 7 days</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>3 Dec</TableCell>
              <TableCell>Grocery store</TableCell>
              <TableCell>
                <Badge variant="secondary">Food</Badge>
              </TableCell>
              <TableCell className="text-right text-expense">−184,20 zł</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>1 Dec</TableCell>
              <TableCell>Salary</TableCell>
              <TableCell>
                <Badge variant="secondary">Income</Badge>
              </TableCell>
              <TableCell className="text-right text-income">12 500,00 zł</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  ),
};
