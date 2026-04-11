import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useLogoApproval, LogoRequest } from '@/hooks/useLogoApproval';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { CheckCircle, XCircle, Clock, Eye } from 'lucide-react';

export function AdminLogoApprovals() {
  const { requests, loading, fetchRequests, approveLogo, denyLogo } = useLogoApproval();
  const [selectedRequest, setSelectedRequest] = useState<LogoRequest | null>(null);
  const [denyReason, setDenyReason] = useState('');
  const [showDenyForm, setShowDenyForm] = useState(false);
  const [filterEmail, setFilterEmail] = useState('');

  // Load requests on mount
  useEffect(() => {
    fetchRequests();
  }, []);

  // Filter requests based on email search
  const filteredRequests = filterEmail
    ? requests.filter((r) =>
        r.student_email.toLowerCase().includes(filterEmail.toLowerCase())
      )
    : requests;

  // Separate requests by status
  const pendingRequests = filteredRequests.filter((r) => r.status === 'pending');
  const approvedRequests = filteredRequests.filter((r) => r.status === 'approved');
  const deniedRequests = filteredRequests.filter((r) => r.status === 'denied');

  const handleApprove = async (request: LogoRequest) => {
    const success = await approveLogo(request.id);
    if (success) {
      setSelectedRequest(null);
    }
  };

  const handleDeny = async (request: LogoRequest) => {
    if (!denyReason.trim()) return;
    const success = await denyLogo(request.id, denyReason);
    if (success) {
      setSelectedRequest(null);
      setDenyReason('');
      setShowDenyForm(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="pt-6 text-center">Loading logo requests...</CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Student Logo Approvals</CardTitle>
          <CardDescription>
            Manage and approve student dashboard logo uploads
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search */}
          <div className="flex gap-2">
            <Input
              placeholder="Search by student email..."
              value={filterEmail}
              onChange={(e) => setFilterEmail(e.target.value)}
              className="flex-1"
            />
            <Button
              variant="outline"
              onClick={() => {
                setFilterEmail('');
                fetchRequests();
              }}
            >
              Reset
            </Button>
          </div>

          {/* Tabs */}
          <Tabs defaultValue="pending" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="pending" className="flex gap-2">
                <Clock className="w-4 h-4" />
                Pending ({pendingRequests.length})
              </TabsTrigger>
              <TabsTrigger value="approved" className="flex gap-2">
                <CheckCircle className="w-4 h-4 text-green-600" />
                Approved ({approvedRequests.length})
              </TabsTrigger>
              <TabsTrigger value="denied" className="flex gap-2">
                <XCircle className="w-4 h-4 text-red-600" />
                Denied ({deniedRequests.length})
              </TabsTrigger>
            </TabsList>

            {/* Pending Requests */}
            <TabsContent value="pending" className="space-y-4">
              {pendingRequests.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No pending logo requests
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingRequests.map((request) => (
                    <div
                      key={request.id}
                      className="border rounded-lg p-4 space-y-3 hover:bg-gray-50"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-medium">{request.student_email}</p>
                          <p className="text-sm text-gray-500">
                            ID: {request.student_id}
                          </p>
                          <p className="text-xs text-gray-400 mt-1">
                            Requested:{' '}
                            {new Date(request.requested_at).toLocaleString()}
                          </p>
                        </div>
                        <Badge variant="outline">
                          {(request.file_size / 1024).toFixed(2)} KB
                        </Badge>
                      </div>

                      {/* Preview Section */}
                      {selectedRequest?.id === request.id && (
                        <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                          <div className="space-y-3">
                            {/* Image Preview */}
                            <div className="flex justify-center">
                              <img
                                src={request.file_url}
                                alt="Logo preview"
                                className="max-h-48 max-w-48 object-contain"
                              />
                            </div>

                            {/* File Info */}
                            <div className="text-sm text-gray-600 space-y-1">
                              <p>
                                <strong>File:</strong> {request.file_name}
                              </p>
                              <p>
                                <strong>Size:</strong>{' '}
                                {(request.file_size / 1024).toFixed(2)} KB
                              </p>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex gap-2">
                              <Button
                                onClick={() => handleApprove(request)}
                                className="flex-1 bg-green-600 hover:bg-green-700"
                              >
                                <CheckCircle className="w-4 h-4 mr-2" />
                                Approve
                              </Button>
                              <Button
                                variant="outline"
                                onClick={() => setShowDenyForm(true)}
                                className="flex-1"
                              >
                                <XCircle className="w-4 h-4 mr-2" />
                                Deny
                              </Button>
                            </div>

                            {/* Deny Form */}
                            {showDenyForm && (
                              <div className="space-y-2 border-t pt-3 mt-3">
                                <label className="text-sm font-medium">
                                  Reason for denial:
                                </label>
                                <textarea
                                  value={denyReason}
                                  onChange={(e) => setDenyReason(e.target.value)}
                                  placeholder="Explain why this logo is being denied (will be shown to student)..."
                                  className="w-full p-2 text-sm border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  rows={3}
                                />
                                <div className="flex gap-2">
                                  <Button
                                    onClick={() => handleDeny(request)}
                                    className="flex-1 bg-red-600 hover:bg-red-700"
                                    disabled={!denyReason.trim()}
                                  >
                                    Confirm Denial
                                  </Button>
                                  <Button
                                    variant="outline"
                                    onClick={() => {
                                      setShowDenyForm(false);
                                      setDenyReason('');
                                    }}
                                    className="flex-1"
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* View Button */}
                      {selectedRequest?.id !== request.id && (
                        <Button
                          variant="outline"
                          onClick={() => setSelectedRequest(request)}
                          className="w-full"
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          View & Review
                        </Button>
                      )}

                      {selectedRequest?.id === request.id && (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            setSelectedRequest(null);
                            setShowDenyForm(false);
                            setDenyReason('');
                          }}
                          className="w-full"
                        >
                          Hide
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Approved Requests */}
            <TabsContent value="approved" className="space-y-4">
              {approvedRequests.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No approved logos yet
                </div>
              ) : (
                <div className="space-y-3">
                  {approvedRequests.map((request) => (
                    <div
                      key={request.id}
                      className="border border-green-200 bg-green-50 rounded-lg p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-medium">{request.student_email}</p>
                          <p className="text-sm text-gray-500">
                            ID: {request.student_id}
                          </p>
                          <p className="text-xs text-gray-400 mt-1">
                            Approved:{' '}
                            {request.reviewed_at
                              ? new Date(request.reviewed_at).toLocaleString()
                              : 'N/A'}
                          </p>
                        </div>
                        <Badge className="bg-green-600">Approved</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Denied Requests */}
            <TabsContent value="denied" className="space-y-4">
              {deniedRequests.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No denied logos
                </div>
              ) : (
                <div className="space-y-3">
                  {deniedRequests.map((request) => (
                    <div
                      key={request.id}
                      className="border border-red-200 bg-red-50 rounded-lg p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-medium">{request.student_email}</p>
                          <p className="text-sm text-gray-500">
                            ID: {request.student_id}
                          </p>
                          <p className="text-xs text-gray-400 mt-1">
                            Denied:{' '}
                            {request.reviewed_at
                              ? new Date(request.reviewed_at).toLocaleString()
                              : 'N/A'}
                          </p>
                          {request.notes && (
                            <p className="text-sm text-red-700 mt-2">
                              <strong>Reason:</strong> {request.notes}
                            </p>
                          )}
                        </div>
                        <Badge variant="destructive">Denied</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
