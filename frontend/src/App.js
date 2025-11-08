import { useState, useEffect, createContext, useContext } from "react";
import "@/App.css";
import axios from "axios";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { Mail, Copy, RefreshCw, Inbox, Trash2, Clock, User } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Email Context for global state
const EmailContext = createContext();

const useEmail = () => {
  const context = useContext(EmailContext);
  if (!context) {
    throw new Error("useEmail must be used within EmailProvider");
  }
  return context;
};

const EmailProvider = ({ children }) => {
  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [accountId, setAccountId] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);

  const value = {
    emailAddress,
    setEmailAddress,
    password,
    setPassword,
    token,
    setToken,
    accountId,
    setAccountId,
    messages,
    setMessages,
    loading,
    setLoading,
    messagesLoading,
    setMessagesLoading,
  };

  return <EmailContext.Provider value={value}>{children}</EmailContext.Provider>;
};

// Generate random username
const generateRandomUsername = () => {
  const adjectives = ['swift', 'bright', 'cool', 'smart', 'quick', 'silent', 'bold', 'happy'];
  const nouns = ['panda', 'tiger', 'eagle', 'dolphin', 'wolf', 'fox', 'hawk', 'lion'];
  const randomAdj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const randomNoun = nouns[Math.floor(Math.random() * nouns.length)];
  const randomNum = Math.floor(Math.random() * 9999);
  return `${randomAdj}${randomNoun}${randomNum}`;
};

// Generate random password
const generatePassword = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < 16; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

// Email Generator Component
const EmailGenerator = () => {
  const { setEmailAddress, setPassword, setToken, setAccountId, setMessages, loading, setLoading } = useEmail();

  const createNewEmail = async () => {
    setLoading(true);
    try {
      // Get available domains
      const domainsResponse = await axios.get(`${API}/email/domains`);
      const domains = domainsResponse.data['hydra:member'];
      
      if (domains.length === 0) {
        toast.error("No domains available");
        return;
      }

      // Select first available domain
      const domain = domains[0].domain;
      const username = generateRandomUsername();
      const email = `${username}@${domain}`;
      const pass = generatePassword();

      // Create account
      const accountResponse = await axios.post(`${API}/email/create-account`, {
        address: email,
        password: pass,
      });

      // Get token
      const tokenResponse = await axios.post(`${API}/email/get-token`, {
        address: email,
        password: pass,
      });

      setEmailAddress(email);
      setPassword(pass);
      setToken(tokenResponse.data.token);
      setAccountId(tokenResponse.data.id);
      setMessages([]);
      
      toast.success("Temporary email created!");
    } catch (error) {
      console.error("Error creating email:", error);
      toast.error("Failed to create email. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex justify-center items-center gap-4">
      <Button 
        data-testid="generate-email-btn"
        onClick={createNewEmail} 
        disabled={loading}
        size="lg"
        className="bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white px-8 py-6 text-lg font-medium rounded-full shadow-lg hover:shadow-xl transition-all duration-300"
      >
        {loading ? (
          <>
            <RefreshCw className="mr-2 h-5 w-5 animate-spin" />
            Generating...
          </>
        ) : (
          <>
            <Mail className="mr-2 h-5 w-5" />
            Generate Temporary Email
          </>
        )}
      </Button>
    </div>
  );
};

// Email Display Component
const EmailDisplay = () => {
  const { emailAddress } = useEmail();

  const copyToClipboard = () => {
    navigator.clipboard.writeText(emailAddress);
    toast.success("Email copied to clipboard!");
  };

  return (
    <Card data-testid="email-display-card" className="bg-white/70 backdrop-blur-sm border-teal-200 shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-teal-700">
          <Inbox className="h-5 w-5" />
          Your Temporary Email
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3">
          <div className="flex-1 bg-teal-50 px-4 py-3 rounded-lg border border-teal-200">
            <p data-testid="email-address" className="font-mono text-lg text-teal-900 break-all">{emailAddress}</p>
          </div>
          <Button 
            data-testid="copy-email-btn"
            onClick={copyToClipboard}
            variant="outline"
            size="icon"
            className="border-teal-300 hover:bg-teal-50 hover:border-teal-400 transition-colors"
          >
            <Copy className="h-4 w-4 text-teal-600" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

// Message List Component
const MessageList = () => {
  const { messages, token, messagesLoading, setMessages, setMessagesLoading } = useEmail();
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [messageDetail, setMessageDetail] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const fetchMessages = async () => {
    if (!token) return;
    
    setMessagesLoading(true);
    try {
      const response = await axios.get(`${API}/email/messages`, {
        params: { token },
      });
      setMessages(response.data['hydra:member'] || []);
    } catch (error) {
      console.error("Error fetching messages:", error);
    } finally {
      setMessagesLoading(false);
    }
  };

  const fetchMessageDetail = async (messageId) => {
    try {
      const response = await axios.get(`${API}/email/message/${messageId}`, {
        params: { token },
      });
      setMessageDetail(response.data);
      setDialogOpen(true);
    } catch (error) {
      console.error("Error fetching message detail:", error);
      toast.error("Failed to load message details");
    }
  };

  const deleteMessage = async (messageId, e) => {
    e.stopPropagation();
    try {
      await axios.delete(`${API}/email/message/${messageId}`, {
        params: { token },
      });
      setMessages(messages.filter(msg => msg.id !== messageId));
      toast.success("Message deleted");
    } catch (error) {
      console.error("Error deleting message:", error);
      toast.error("Failed to delete message");
    }
  };

  // Auto-refresh messages every 5 seconds
  useEffect(() => {
    if (token) {
      fetchMessages();
      const interval = setInterval(fetchMessages, 5000);
      return () => clearInterval(interval);
    }
  }, [token]);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <>
      <Card data-testid="message-list-card" className="bg-white/70 backdrop-blur-sm border-teal-200 shadow-lg">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-teal-700">
              <Mail className="h-5 w-5" />
              Inbox ({messages.length})
            </CardTitle>
            <Button 
              data-testid="refresh-messages-btn"
              onClick={fetchMessages}
              variant="ghost"
              size="sm"
              disabled={messagesLoading}
              className="hover:bg-teal-50"
            >
              <RefreshCw className={`h-4 w-4 ${messagesLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
          <CardDescription className="text-teal-600">Messages refresh automatically every 5 seconds</CardDescription>
        </CardHeader>
        <CardContent>
          {messagesLoading && messages.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-12 text-teal-600">
              <Inbox className="h-16 w-16 mx-auto mb-4 opacity-30" />
              <p className="text-lg">No messages yet</p>
              <p className="text-sm mt-2 opacity-70">Waiting for incoming emails...</p>
            </div>
          ) : (
            <ScrollArea className="h-[400px] pr-4">
              <div className="space-y-2">
                {messages.map((message, index) => (
                  <div key={message.id}>
                    <div
                      data-testid={`message-item-${index}`}
                      onClick={() => fetchMessageDetail(message.id)}
                      className="p-4 hover:bg-teal-50 rounded-lg cursor-pointer transition-colors border border-transparent hover:border-teal-200 group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <User className="h-4 w-4 text-teal-500 flex-shrink-0" />
                            <p className="font-medium text-teal-900 truncate">{message.from.name || message.from.address}</p>
                          </div>
                          <p className="font-semibold text-gray-900 mb-1 truncate">{message.subject}</p>
                          <p className="text-sm text-gray-600 truncate">{message.intro}</p>
                          <div className="flex items-center gap-1 mt-2 text-xs text-teal-600">
                            <Clock className="h-3 w-3" />
                            {formatDate(message.createdAt)}
                          </div>
                        </div>
                        <Button
                          data-testid={`delete-message-btn-${index}`}
                          onClick={(e) => deleteMessage(message.id, e)}
                          variant="ghost"
                          size="icon"
                          className="opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 transition-all flex-shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    {index < messages.length - 1 && <Separator className="my-2" />}
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Message Detail Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent data-testid="message-detail-dialog" className="max-w-2xl max-h-[80vh] overflow-y-auto">
          {messageDetail && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl text-teal-700">{messageDetail.subject}</DialogTitle>
                <DialogDescription>
                  <div className="space-y-2 text-sm mt-3">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-teal-500" />
                      <span className="font-medium">From:</span>
                      <span>{messageDetail.from.name || messageDetail.from.address}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-teal-500" />
                      <span className="font-medium">Date:</span>
                      <span>{formatDate(messageDetail.createdAt)}</span>
                    </div>
                  </div>
                </DialogDescription>
              </DialogHeader>
              <Separator className="my-4" />
              <div className="prose prose-sm max-w-none">
                {messageDetail.html ? (
                  <div dangerouslySetInnerHTML={{ __html: messageDetail.html }} />
                ) : (
                  <p className="whitespace-pre-wrap text-gray-700">{messageDetail.text}</p>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

// Main Dashboard
const Dashboard = () => {
  const { emailAddress, setEmailAddress, setPassword, setToken, setAccountId, setMessages, loading } = useEmail();

  const resetEmail = () => {
    setEmailAddress("");
    setPassword("");
    setToken("");
    setAccountId("");
    setMessages([]);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-cyan-50 via-teal-50 to-blue-50">
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="bg-gradient-to-br from-teal-500 to-cyan-500 p-3 rounded-2xl shadow-lg">
              <Mail className="h-8 w-8 text-white" />
            </div>
            <h1 className="text-5xl font-bold bg-gradient-to-r from-teal-600 to-cyan-600 bg-clip-text text-transparent" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              Instant Inbox
            </h1>
          </div>
          <p className="text-lg text-teal-700 max-w-2xl mx-auto" style={{ fontFamily: 'Inter, sans-serif' }}>
            Get a temporary email address instantly. Perfect for testing, signups, or protecting your privacy.
          </p>
        </div>

        {/* Main Content */}
        <div className="space-y-6">
          {!emailAddress ? (
            <div className="flex flex-col items-center justify-center py-20">
              <EmailGenerator />
            </div>
          ) : (
            <>
              <div className="flex justify-between items-center">
                <EmailDisplay />
                <Button 
                  data-testid="generate-new-email-btn"
                  onClick={resetEmail}
                  variant="outline"
                  disabled={loading}
                  className="border-teal-300 hover:bg-teal-50 text-teal-700 hover:text-teal-800 transition-colors"
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Generate New Email
                </Button>
              </div>
              <MessageList />
            </>
          )}
        </div>

        {/* Footer */}
        <div className="mt-16 text-center text-sm text-teal-600">
          <p>Powered by Mail.tm • Emails are temporary and will be deleted</p>
        </div>
      </div>
    </div>
  );
};

function App() {
  return (
    <EmailProvider>
      <Dashboard />
    </EmailProvider>
  );
}

export default App;