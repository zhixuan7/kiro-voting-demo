import * as ToastPrimitive from '@radix-ui/react-toast';
import { X } from 'lucide-react';
import type { ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/utils';

export const ToastProvider = ToastPrimitive.Provider;
export const ToastTitle = ToastPrimitive.Title;
export const ToastDescription = ToastPrimitive.Description;

export function ToastViewport({ className, ...props }: ComponentPropsWithoutRef<typeof ToastPrimitive.Viewport>) {
  return (
    <ToastPrimitive.Viewport
      className={cn('fixed bottom-0 right-0 z-[60] flex w-full max-w-[420px] flex-col gap-1 p-2', className)}
      {...props}
    />
  );
}

export function Toast({ className, children, ...props }: ComponentPropsWithoutRef<typeof ToastPrimitive.Root>) {
  return (
    <ToastPrimitive.Root
      className={cn('relative rounded-lg border border-line bg-white p-2 pr-5 shadow-raised', className)}
      {...props}
    >
      {children}
      <ToastPrimitive.Close aria-label="Dismiss" className="absolute right-1 top-1 rounded-md p-0.5 text-muted">
        <X size={16} aria-hidden="true" />
      </ToastPrimitive.Close>
    </ToastPrimitive.Root>
  );
}
