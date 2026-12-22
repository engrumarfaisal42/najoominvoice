import { useState, useCallback } from 'react';
import QrScanner from '@/components/invoice/QrScanner';
import { parseZatcaQr, zatcaDateToInput, zatcaTimeToInput } from '@/lib/zatcaQr';
import { decodeFile } from '@/lib/qr-decode';
import { useNavigate } from '@/lib/router-compat';
import AppLayout from '@/components/layout/AppLayout';
import CameraCapture from '@/components/invoice/CameraCapture';
import InvoiceForm from '@/components/invoice/InvoiceForm';
import MessagePreview from '@/components/invoice/MessagePreview';
import CustomerList from '@/components/customers/CustomerList';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCustomers } from '@/hooks/useCustomers';
import { useInvoices } from '@/hooks/useInvoices';
import { usePayments } from '@/hooks/usePayments';
import { supabase } from '@/integrations/supabase/client';
import { extractInvoice, type ExtractInvoiceResult } from '@/lib/extractInvoice.functions';
import { Customer, ExtractedInvoiceData, Invoice } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Users, CheckCircle, QrCode, ImagePlus } from 'lucide-react';

type Step = 'customer' | 'capture' | 'review' | 'preview' | 'done';

const OCR_MAX_BASE64_LENGTH = 1_000_000;
const OCR_MAX_DIMENSION = 1600;

const readFileAsBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result.split(',')[1] : '';
      if (result) resolve(result);
      else reject(new Error('Could not read image data'));
    };
    reader.onerror = () => reject(new Error('Could not read image data'));
    reader.readAsDataURL(file);
  });

const loadImageElement = (file: File) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not process image'));
    };

    image.src = objectUrl;
  });

const getOptimizedImageBase64 = async (file: File) => {
  const originalBase64 = await readFileAsBase64(file);
  if (originalBase64.length <= OCR_MAX_BASE64_LENGTH) {
    return originalBase64;
  }

  const image = await loadImageElement(file);
  const scale = Math.min(1, OCR_MAX_DIMENSION / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d');
  if (!context) {
    return originalBase64;
  }

  context.drawImage(image, 0, 0, width, height);

  for (const quality of [0.82, 0.72, 0.62, 0.55]) {
    const compressedBase64 = canvas.toDataURL('image/jpeg', quality).split(',')[1] || '';
    if (compressedBase64.length > 0 && compressedBase64.length <= OCR_MAX_BASE64_LENGTH) {
      return compressedBase64;
    }
  }

  return canvas.toDataURL('image/jpeg', 0.5).split(',')[1] || originalBase64;
};

export default function Capture() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { customers } = useCustomers();
  const { invoices, createInvoice } = useInvoices();
  const { getTotalPayments } = usePayments();
  
  const [step, setStep] = useState<Step>('customer');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [extractedData, setExtractedData] = useState<ExtractedInvoiceData | null>(null);
  const [capturedImage, setCapturedImage] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string>('');
  const [createdInvoice, setCreatedInvoice] = useState<Invoice | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [invoiceTime, setInvoiceTime] = useState('');
  const [isScanningNumber, setIsScanningNumber] = useState(false);

  const scanInvoiceNumber = async (file: File) => {
    setIsScanningNumber(true);
    try {
      const imageBase64 = await getOptimizedImageBase64(file);
      const sessionToken = localStorage.getItem('invoice_app_session') || '';
      const data = await extractInvoice({ data: { imageBase64, sessionToken } });
      const ai = data.data;
      const num = (ai?.invoice_number || '').toString().trim();
      if (!num) {
        toast({ title: 'Invoice number nahi mila', description: 'Please type it manually.', variant: 'destructive' });
        return;
      }
      setExtractedData((prev) => ({
        invoice_number: num,
        invoice_date: prev?.invoice_date || ai?.invoice_date || '',
        amount: prev?.amount || ai?.amount || '',
        invoice_time: prev?.invoice_time,
      }) as ExtractedInvoiceData);
      toast({ title: 'Invoice number mil gaya', description: num });
    } catch {
      toast({ title: 'Invoice number nahi mila', description: 'Please type it manually.', variant: 'destructive' });
    } finally {
      setIsScanningNumber(false);
    }
  };

  const handleCustomerSelect = (customer: Customer) => {
    setSelectedCustomer(customer);
    setStep('capture');
  };

  const [showQr, setShowQr] = useState(false);

  const handleQrResult = useCallback((text: string) => {
    setShowQr(false);
    const qr = parseZatcaQr(text);
    if (!qr) {
      toast({ title: 'QR not readable', description: 'Please use photo or enter manually', variant: 'destructive' });
      return;
    }
    setCapturedImage(new File([], 'manual-entry.jpg', { type: 'image/jpeg' }));
    setExtractedData({
      invoice_number: '',
      invoice_date: zatcaDateToInput(qr.timestamp),
      amount: parseFloat(qr.total!).toFixed(2),
      invoice_time: zatcaTimeToInput(qr.timestamp),
    });
    toast({ title: 'QR scanned!', description: `Total: ${qr.total} SAR` });
    setStep('review');
  }, [toast]);

  const handleCapture = async (_imageBase64: string, file: File) => {
    setCapturedImage(file);
    setIsProcessing(true);

    try {
      const sessionToken = localStorage.getItem('invoice_app_session') || '';
      const qrPromise = decodeFile(file).then((t) => (t ? parseZatcaQr(t) : null)).catch(() => null);
      const optimizedImageBase64 = await getOptimizedImageBase64(file);
      const aiPromise = extractInvoice({ data: { imageBase64: optimizedImageBase64, sessionToken } })
        .then((result) => ({ data: result as ExtractInvoiceResult | null, error: null as Error | null }))
        .catch((err: Error) => ({ data: null as ExtractInvoiceResult | null, error: err }));
      const [qr, { data, error }] = await Promise.all([qrPromise, aiPromise]);

      if (error && !qr) throw error;

      const ai = data?.success ? data.data : null;
      if (qr || ai) {
        // QR is exact for amount/date/time; AI supplies invoice number
        setExtractedData({
          invoice_number: ai?.invoice_number || '',
          invoice_date: qr ? zatcaDateToInput(qr.timestamp) || ai?.invoice_date || '' : ai?.invoice_date || '',
          amount: qr ? parseFloat(qr.total!).toFixed(2) : ai?.amount || '',
          invoice_time: qr ? zatcaTimeToInput(qr.timestamp) : undefined,
        });
        toast({
          title: qr ? 'QR + AI data extracted!' : 'Invoice data extracted!',
          description: qr ? 'Amount, date & time from QR' : 'No QR found — please check the amount',
        });
      } else {
        toast({
          title: 'Could not extract data',
          description: data?.error || 'Please enter the details manually',
        });
      }
    } catch (error: any) {
      console.error('[Capture] Extraction error:', error);
      toast({
        title: 'Extraction failed',
        description: error?.message === 'Failed to send a request to the Edge Function'
          ? 'Image upload was too large for OCR. The app now compresses photos automatically, so please try again.'
          : error?.message || 'Please enter the details manually',
        variant: 'destructive',
      });
    }

    setIsProcessing(false);
    setStep('review');
  };

  const handleInvoiceSubmit = async (data: { invoice_number: string; invoice_date: string; amount: number; invoice_time?: string | undefined }) => {
    if (!selectedCustomer || !capturedImage) return;
    setInvoiceTime(data.invoice_time || '');

    setIsUploading(true);

    try {
      let publicUrl = '';
      const isManualEntry = capturedImage.size === 0;

      if (!isManualEntry) {
        const fileName = `${selectedCustomer.id}/${Date.now()}_${capturedImage.name}`;
        const { error: uploadError } = await supabase.storage
          .from('invoices')
          .upload(fileName, capturedImage);

        if (uploadError) throw uploadError;

        const { data: { publicUrl: url } } = supabase.storage
          .from('invoices')
          .getPublicUrl(fileName);
        publicUrl = url;
      }

      setImageUrl(publicUrl);

      // Create invoice record
      const result = await createInvoice.mutateAsync({
        customer_id: selectedCustomer.id,
        invoice_number: data.invoice_number,
        invoice_date: data.invoice_date,
        amount: data.amount,
        image_url: publicUrl,
      });

      // Auto-apply existing credit to the new invoice
      const currentCredit = Number(selectedCustomer.credit_balance ?? 0);
      if (currentCredit > 0.01) {
        const invoiceAmount = data.amount;
        if (currentCredit >= invoiceAmount) {
          // Credit fully covers the invoice — mark paid, reduce credit
          await supabase.from('invoices').update({ status: 'paid' }).eq('id', result.id);
          const newCredit = Math.round((currentCredit - invoiceAmount) * 100) / 100;
          await supabase.from('customers').update({ credit_balance: Math.abs(newCredit) < 0.01 ? 0 : newCredit }).eq('id', selectedCustomer.id);
          toast({ title: 'Credit applied', description: `Invoice auto-paid from ${currentCredit.toFixed(2)} SAR credit` });
        } else {
          // Credit partially covers — use all credit, invoice stays pending
          await supabase.from('customers').update({ credit_balance: 0 }).eq('id', selectedCustomer.id);
          toast({ title: 'Credit applied', description: `${currentCredit.toFixed(2)} SAR credit applied, remaining due: ${(invoiceAmount - currentCredit).toFixed(2)} SAR` });
        }
      }

      setCreatedInvoice(result as Invoice);
      setStep('preview');
    } catch (error) {
      console.error('Error creating invoice:', error);
      toast({ 
        title: 'Failed to create invoice',
        variant: 'destructive',
      });
    }

    setIsUploading(false);
  };

  const handleMessageSent = async (language: 'english' | 'arabic') => {
    if (createdInvoice) {
      await supabase
        .from('invoices')
        .update({ 
          status: 'sent', 
          sent_at: new Date().toISOString(),
          language,
        })
        .eq('id', createdInvoice.id);
    }
    setStep('done');
  };

  const handleNewInvoice = () => {
    setStep('customer');
    setSelectedCustomer(null);
    setExtractedData(null);
    setCapturedImage(null);
    setImageUrl('');
    setCreatedInvoice(null);
  };

  // Calculate net balance for a customer (total invoices - total payments)
  const getNetBalance = (customerId: string) => {
    const totalInvoiceAmount = invoices
      .filter(inv => inv.customer_id === customerId)
      .reduce((sum, inv) => sum + Number(inv.amount), 0);
    const totalPaid = getTotalPayments(customerId);
    return totalInvoiceAmount - totalPaid;
  };

  // For the message preview, calculate total balance including the newly created invoice
  // Exclude the created invoice from existing invoices to avoid double-counting if it's already fetched
  const totalBalance = selectedCustomer && createdInvoice
    ? (() => {
        const existingInvoiceTotal = invoices
          .filter(inv => inv.customer_id === selectedCustomer.id && inv.id !== createdInvoice.id)
          .reduce((sum, inv) => sum + Number(inv.amount), 0);
        const totalPaid = getTotalPayments(selectedCustomer.id);
        return existingInvoiceTotal + Number(createdInvoice.amount) - totalPaid;
      })()
    : selectedCustomer
      ? getNetBalance(selectedCustomer.id)
      : 0;

  return (
    <AppLayout title="Capture Invoice">
      <div className="space-y-4">
        {step !== 'customer' && step !== 'done' && (
          <Button
            variant="ghost"
            onClick={() => {
              if (step === 'capture') setStep('customer');
              else if (step === 'review') setStep('capture');
              else if (step === 'preview') setStep('review');
            }}
            className="mb-2"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        )}

        {step === 'customer' && (
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Select Customer
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Choose a customer to send the invoice to
                </p>
              </CardContent>
            </Card>
            <CustomerList
              customers={customers}
              onEdit={() => {}}
              onDelete={() => {}}
              onSelect={handleCustomerSelect}
              selectable
              getBalance={getNetBalance}
            />
            {customers.length === 0 && (
              <Button 
                variant="outline" 
                className="w-full h-12"
                onClick={() => navigate('/customers')}
              >
                Add Your First Customer
              </Button>
            )}
          </div>
        )}

        {step === 'capture' && selectedCustomer && (
          <div className="space-y-4">
            <Card>
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">
                  Customer: <span className="font-medium text-foreground">{selectedCustomer.name}</span>
                </p>
              </CardContent>
            </Card>
            {showQr ? (
              <QrScanner onResult={handleQrResult} onClose={() => setShowQr(false)} />
            ) : (
              <Button className="w-full h-14 text-base" onClick={() => setShowQr(true)}>
                <QrCode className="w-5 h-5 mr-2" />
                Scan Invoice QR Code (Best)
              </Button>
            )}
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">Or AI photo</span>
              </div>
            </div>
            <CameraCapture onCapture={handleCapture} isProcessing={isProcessing} />
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">Or</span>
              </div>
            </div>
            <Button
              variant="outline"
              className="w-full h-12"
              onClick={() => {
                setCapturedImage(new File([], 'manual-entry.jpg', { type: 'image/jpeg' }));
                setExtractedData(null);
                setStep('review');
              }}
            >
              Enter Invoice Details Manually
            </Button>
          </div>
        )}

        {step === 'review' && selectedCustomer && (
          <>
          <Card>
            <CardContent className="pt-4 space-y-2">
              <p className="text-sm font-medium flex items-center gap-2">
                <ImagePlus className="w-4 h-4" /> Invoice Photo (optional)
              </p>
              {capturedImage && capturedImage.size > 0 ? (
                <p className="text-sm text-primary">✓ Photo attached: {capturedImage.name}</p>
              ) : (
                <p className="text-xs text-muted-foreground">No photo attached yet</p>
              )}
              <label className="block">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) { setCapturedImage(f); scanInvoiceNumber(f); }
                    e.target.value = '';
                  }}
                />
                <span className="inline-flex w-full items-center justify-center h-11 rounded-md border border-input bg-background text-sm font-medium cursor-pointer hover:bg-accent">
                  {capturedImage && capturedImage.size > 0 ? 'Change Photo' : 'Attach Photo'}
                </span>
              </label>
              <label className="block">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  disabled={isScanningNumber}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      if (!capturedImage || capturedImage.size === 0) setCapturedImage(f);
                      scanInvoiceNumber(f);
                    }
                    e.target.value = '';
                  }}
                />
                <span className="inline-flex w-full items-center justify-center h-11 rounded-md bg-primary text-primary-foreground text-sm font-medium cursor-pointer">
                  {isScanningNumber ? 'Reading Invoice Number...' : '✨ Scan Invoice Number with AI'}
                </span>
              </label>
            </CardContent>
          </Card>
          <InvoiceForm
            extractedData={extractedData || undefined}
            customer={selectedCustomer}
            onSubmit={handleInvoiceSubmit}
            isLoading={isUploading}
          />
          </>
        )}

        {step === 'preview' && selectedCustomer && createdInvoice && (
          <MessagePreview
            customer={selectedCustomer}
            invoice={createdInvoice}
            totalBalance={totalBalance}
            imageUrl={imageUrl}
            invoiceTime={invoiceTime}
            onSent={handleMessageSent}
          />
        )}

        {step === 'done' && (
          <Card>
            <CardContent className="py-8 text-center">
              <CheckCircle className="w-16 h-16 text-primary mx-auto mb-4" />
              <h2 className="text-xl font-bold mb-2">Invoice Sent!</h2>
              <p className="text-muted-foreground mb-6">
                The invoice has been sent to {selectedCustomer?.name} via WhatsApp
              </p>
              <div className="flex flex-col gap-3">
                <Button
                  onClick={() => {
                    setExtractedData(null);
                    setCapturedImage(null);
                    setImageUrl('');
                    setCreatedInvoice(null);
                    setStep('capture');
                  }}
                  className="w-full h-12"
                >
                  Add Another Invoice (Same Customer)
                </Button>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => navigate('/history')}
                    className="flex-1 h-12"
                  >
                    View History
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleNewInvoice}
                    className="flex-1 h-12"
                  >
                    New Customer Invoice
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
