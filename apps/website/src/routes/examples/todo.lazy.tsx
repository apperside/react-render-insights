import { createLazyFileRoute } from '@tanstack/react-router';
import { TodoDemo } from '../../components/examples/TodoDemo';
import { DemoPageLayout } from '../../components/examples/DemoPageLayout';
import {
  PerformanceIssuesCard,
  type DemoIssue,
} from '../../components/examples/PerformanceIssuesCard';

export const Route = createLazyFileRoute('/examples/todo')({
  component: TodoPage,
});

const TODO_ISSUES: readonly DemoIssue[] = [
  { strong: 'TodoItem', text: ' components re-render when sibling todos change' },
  { strong: 'Input changes', text: ' cause entire todo list to re-render' },
  { strong: 'Filter operation', text: ' runs on every render (not memoized)' },
  { strong: 'TodoStats', text: ' recalculates stats on every keystroke' },
  {
    strong: 'Inline functions',
    text: ' (handleToggle, handleDelete) cause all items to re-render',
  },
  { strong: 'TodoHeader', text: ' re-renders when todos change' },
];

const TODO_ISSUES_FOOTER =
  "React Render Insights would highlight each TodoItem with different colors based on why they're rendering, making it obvious which optimizations to apply.";

function TodoPage() {
  return (
    <DemoPageLayout maxWidthClass="max-w-4xl">
      <TodoDemo />
      <PerformanceIssuesCard issues={TODO_ISSUES} footer={TODO_ISSUES_FOOTER} />
    </DemoPageLayout>
  );
}
