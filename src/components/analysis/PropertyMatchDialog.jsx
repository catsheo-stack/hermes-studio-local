import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { MapPin } from 'lucide-react';

/**
 * Confirmation popup shown when an email's extracted property address
 * matches multiple existing Properties. Lets the user pick the correct one.
 */
export default function PropertyMatchDialog({ matches, extractedAddress, onSelect, onSkip }) {
  return (
    <Dialog open={true} onOpenChange={(open) => !open && onSkip()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <MapPin className="w-5 h-5 text-primary" />
            Which property should this analysis use?
          </DialogTitle>
          <DialogDescription>
            Multiple properties match &ldquo;{extractedAddress}&rdquo;. Please select the correct one, or skip to leave unlinked.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-2">
          {matches.map(({ property, confidence }, idx) => (
            <button
              key={property.id || idx}
              type="button"
              onClick={() => onSelect(property)}
              className="w-full text-left p-3 rounded-lg border border-border hover:bg-accent hover:border-primary/50 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium truncate">{property.address}</span>
                <span className="text-xs text-muted-foreground flex-shrink-0">{Math.round(confidence * 100)}% match</span>
              </div>
            </button>
          ))}
        </div>
        <div className="flex justify-end pt-2">
          <Button variant="outline" type="button" onClick={onSkip} className="min-h-[40px]">
            Leave unlinked
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}