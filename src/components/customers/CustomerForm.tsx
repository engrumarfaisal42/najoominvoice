import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Customer } from '@/types';
import { displayPhone, validateSaudiPhone, formatSaudiPhone } from '@/lib/phoneFormat';
import { transliterateToArabic } from '@/lib/transliterate';
import { UserPlus, Save, Languages, ContactRound } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface CustomerFormProps {
  customer?: Customer | undefined;
  onSubmit: (data: { name: string; name_ar?: string | undefined; phone: string }) => void;
  onCancel?: (() => void) | undefined;
  isLoading?: boolean | undefined;
}

export default function CustomerForm({ customer, onSubmit, onCancel, isLoading }: CustomerFormProps) {
  const { toast } = useToast();
  const [name, setName] = useState(customer?.name || '');
  const [nameAr, setNameAr] = useState(customer?.name_ar || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [phoneError, setPhoneError] = useState('');
  const [contactsSupported, setContactsSupported] = useState(false);

  useEffect(() => {
    setContactsSupported('contacts' in navigator && 'ContactsManager' in window);
  }, []);

  const pickContact = async () => {
    try {
      const contacts = await (navigator as any).contacts.select(
        ['name', 'tel'],
        { multiple: false }
      );
      if (contacts?.length > 0) {
        const contact = contacts[0];
        if (contact.name?.[0]) setName(contact.name[0]);
        if (contact.tel?.[0]) {
          const tel = contact.tel[0].replace(/[\s\-()]/g, '');
          setPhone(tel);
          handlePhoneChange(tel);
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'TypeError') {
        toast({ title: 'Could not access contacts', variant: 'destructive' });
      }
    }
  };

  // Auto-transliterate English name to Arabic
  useEffect(() => {
    if (name && !customer?.name_ar) {
      const transliterated = transliterateToArabic(name);
      setNameAr(transliterated);
    }
  }, [name, customer?.name_ar]);

  const handlePhoneChange = (value: string) => {
    setPhone(value);
    if (value && !validateSaudiPhone(value)) {
      setPhoneError('Please enter a valid Saudi mobile number');
    } else {
      setPhoneError('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateSaudiPhone(phone)) {
      setPhoneError('Please enter a valid Saudi mobile number');
      return;
    }
    onSubmit({ 
      name, 
      name_ar: nameAr || undefined,
      phone: formatSaudiPhone(phone) 
    });
  };

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="text-lg flex items-center gap-2">
          <UserPlus className="w-5 h-5" />
          {customer ? 'Edit Customer' : 'Add New Customer'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {contactsSupported && !customer && (
            <Button
              type="button"
              variant="outline"
              onClick={pickContact}
              className="w-full h-12"
            >
              <ContactRound className="w-5 h-5 mr-2" />
              Pick from Contacts
            </Button>
          )}

          <div className="space-y-2">
            <Label htmlFor="name">Customer Name (English)</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter customer name"
              className="h-12"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="nameAr" className="flex items-center gap-2">
              <Languages className="w-4 h-4" />
              Arabic Name (Auto-generated)
            </Label>
            <Input
              id="nameAr"
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder="الاسم بالعربية"
              className="h-12 text-right"
              dir="rtl"
            />
            <p className="text-xs text-muted-foreground">
              Auto-transliterated from English. You can edit manually if needed.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone Number (+966)</Label>
            <Input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="05X XXX XXXX"
              className={`h-12 ${phoneError ? 'border-destructive' : ''}`}
              required
            />
            {phone && !phoneError && (
              <p className="text-sm text-muted-foreground">
                Will be saved as: {displayPhone(phone)}
              </p>
            )}
            {phoneError && (
              <p className="text-sm text-destructive">{phoneError}</p>
            )}
          </div>

          <div className="flex gap-3 pt-2">
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel} className="flex-1 h-12">
                Cancel
              </Button>
            )}
            <Button type="submit" className="flex-1 h-12" disabled={isLoading || !!phoneError}>
              <Save className="w-4 h-4 mr-2" />
              {customer ? 'Update' : 'Add Customer'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
