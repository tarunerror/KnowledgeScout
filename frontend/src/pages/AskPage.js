import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, Send, Loader, ExternalLink, Trash2, FileText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { apiService } from '../services/api';

const AskPage = () => {
  const [query, setQuery] = useState('');
  const [k, setK] = useState(5);
  const [loading, setLoading] = useState(false);
  const [conversation, setConversation] = useState([]);
  const [error, setError] = useState(null);
  const [streamingAnswer, setStreamingAnswer] = useState('');
  const [streamingSources, setStreamingSources] = useState([]);
  const conversationEndRef = useRef(null);

  const scrollToBottom = () => {
    conversationEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversation, streamingAnswer]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;

    const currentQuery = query.trim();
    setLoading(true);
    setError(null);
    setStreamingAnswer('');
    setStreamingSources([]);

    // Add user question to conversation
    setConversation(prev => [...prev, { type: 'question', content: currentQuery }]);
    setQuery('');

    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:8000'}/api/ask/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query: currentQuery, k: parseInt(k) }),
      });

      if (!response.ok) {
        throw new Error('Failed to get answer');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullAnswer = '';
      let sources = [];

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            try {
              const parsed = JSON.parse(data);
              
              if (parsed.type === 'sources') {
                sources = parsed.data;
                setStreamingSources(parsed.data);
              } else if (parsed.type === 'token') {
                fullAnswer += parsed.data;
                setStreamingAnswer(fullAnswer);
              } else if (parsed.type === 'done') {
                // Streaming complete, add to conversation
                setConversation(prev => [...prev, {
                  type: 'answer',
                  content: fullAnswer,
                  sources: sources,
                  cached: parsed.cached
                }]);
                setStreamingAnswer('');
                setStreamingSources([]);
              } else if (parsed.type === 'error') {
                throw new Error(parsed.data);
              }
            } catch (e) {
              console.error('Error parsing SSE data:', e);
            }
          }
        }
      }
    } catch (err) {
      console.error('Error asking question:', err);
      setError(err.message || 'Failed to get answer');
      setStreamingAnswer('');
      setStreamingSources([]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearConversation = () => {
    setConversation([]);
    setQuery('');
    setError(null);
    setStreamingAnswer('');
    setStreamingSources([]);
  };

  return (
    <div className="max-w-6xl mx-auto h-full flex flex-col animate-fade-in">
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent mb-3">
              Ask Questions
            </h1>
            <p className="text-gray-600 text-lg">Ask questions about your uploaded documents</p>
          </div>
          {conversation.length > 0 && (
            <button
              onClick={handleClearConversation}
              className="btn-secondary flex items-center shadow-md"
            >
              <Trash2 className="mr-2" size={16} />
              Clear Conversation
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-6 overflow-hidden">
        {/* Conversation History */}
        <div className="card flex-1 flex flex-col overflow-hidden border-l-4 border-accent-500">
          <h2 className="text-xl font-bold mb-6 flex items-center text-gray-800">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-500 to-accent-600 flex items-center justify-center mr-3 shadow-lg shadow-accent-500/30">
              <MessageCircle className="text-white" size={20} />
            </div>
            Conversation
          </h2>

          <div className="flex-1 overflow-y-auto space-y-4 pr-2" style={{ maxHeight: 'calc(100vh - 400px)' }}>
            {error && (
              <div className="bg-gradient-to-r from-red-50 to-red-100/50 border-l-4 border-red-500 rounded-xl p-5 shadow-md animate-slide-down">
                <p className="text-red-800 font-medium">{error}</p>
              </div>
            )}

            {conversation.length === 0 && !streamingAnswer && !error && (
              <div className="text-center py-16 bg-gradient-to-br from-gray-50 to-gray-100/50 rounded-xl">
                <MessageCircle size={64} className="mx-auto mb-4 text-gray-300" />
                <p className="text-gray-500 text-lg font-medium">Ask a question to get started</p>
                <p className="text-gray-400 text-sm mt-2">I'll search through your documents to find the answer</p>
              </div>
            )}

            {conversation.map((item, index) => (
              <div key={index} className="animate-slide-up">
                {item.type === 'question' ? (
                  <div className="bg-gradient-to-r from-blue-50 to-blue-100/50 rounded-2xl p-5 shadow-sm border border-blue-200/50">
                    <div className="flex items-start">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center mr-4 flex-shrink-0 shadow-lg shadow-blue-500/30 font-bold">
                        Q
                      </div>
                      <div className="flex-1">
                        <p className="text-gray-900 font-medium text-lg">{item.content}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-gradient-to-r from-green-50 to-green-100/50 rounded-2xl p-5 shadow-sm border border-green-200/50">
                    <div className="flex items-start">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500 to-green-600 text-white flex items-center justify-center mr-4 flex-shrink-0 shadow-lg shadow-green-500/30 font-bold">
                        A
                      </div>
                      <div className="flex-1">
                        {item.cached && (
                          <span className="text-xs bg-gradient-to-r from-blue-500 to-blue-600 text-white px-3 py-1 rounded-full mb-3 inline-block shadow-sm font-semibold">
                            ⚡ Cached
                          </span>
                        )}
                        <div className="prose prose-sm max-w-none text-gray-800">
                          <ReactMarkdown>{item.content}</ReactMarkdown>
                        </div>
                        
                        {item.sources && item.sources.length > 0 && (
                          <div className="mt-5 pt-5 border-t-2 border-gray-200">
                            <h4 className="font-bold text-gray-900 mb-3 text-sm flex items-center">
                              <span className="w-6 h-6 rounded-lg bg-primary-500 text-white flex items-center justify-center mr-2 text-xs">
                                {item.sources.length}
                              </span>
                              Sources
                            </h4>
                            <div className="space-y-2">
                              {item.sources.map((source, idx) => (
                                <div key={idx} className="bg-white border-2 border-gray-200 hover:border-primary-300 rounded-xl p-3 text-sm transition-all duration-300 hover:shadow-md">
                                  <div className="flex items-center justify-between">
                                    <div className="flex-1">
                                      <h5 className="font-bold text-gray-900 text-sm">
                                        {source.title}
                                      </h5>
                                      <p className="text-xs text-gray-600 mt-1 flex items-center">
                                        <FileText size={12} className="mr-1" />
                                        {source.filename} {source.page && `- Page ${source.page}`}
                                      </p>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                      <span className="text-xs bg-gradient-to-r from-green-400 to-green-500 text-white px-3 py-1.5 rounded-lg font-bold shadow-sm">
                                        {(source.relevance_score * 100).toFixed(1)}%
                                      </span>
                                      <button
                                        onClick={() => {
                                          window.location.href = `/docs#${source.document_id}`;
                                        }}
                                        className="text-primary-600 hover:text-primary-800"
                                        title="View document"
                                      >
                                        <ExternalLink size={12} />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* Streaming answer */}
            {streamingAnswer && (
              <div className="bg-gradient-to-r from-green-50 to-green-100/50 rounded-2xl p-5 shadow-sm border border-green-200/50 animate-pulse-subtle">
                <div className="flex items-start">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500 to-green-600 text-white flex items-center justify-center mr-4 flex-shrink-0 shadow-lg shadow-green-500/30 font-bold">
                    A
                  </div>
                  <div className="flex-1">
                    <div className="prose prose-sm max-w-none text-gray-800">
                      <ReactMarkdown>{streamingAnswer}</ReactMarkdown>
                    </div>
                    <span className="inline-block w-2 h-5 bg-green-500 ml-1 animate-pulse rounded"></span>
                    
                    {streamingSources.length > 0 && (
                      <div className="mt-5 pt-5 border-t-2 border-gray-200">
                        <h4 className="font-bold text-gray-900 mb-3 text-sm flex items-center">
                          <span className="w-6 h-6 rounded-lg bg-primary-500 text-white flex items-center justify-center mr-2 text-xs">
                            {streamingSources.length}
                          </span>
                          Sources
                        </h4>
                        <div className="space-y-2">
                          {streamingSources.map((source, idx) => (
                            <div key={idx} className="bg-white border-2 border-gray-200 rounded-xl p-3 text-sm">
                              <div className="flex items-center justify-between">
                                <div className="flex-1">
                                  <h5 className="font-bold text-gray-900 text-sm">
                                    {source.title}
                                  </h5>
                                  <p className="text-xs text-gray-600 mt-1">
                                    {source.filename} {source.page && `- Page ${source.page}`}
                                  </p>
                                </div>
                                <span className="text-xs bg-gradient-to-r from-green-400 to-green-500 text-white px-3 py-1.5 rounded-lg font-bold shadow-sm">
                                  {(source.relevance_score * 100).toFixed(1)}%
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div ref={conversationEndRef} />
          </div>
        </div>

        {/* Question Form */}
        <div className="card border-l-4 border-primary-500">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex gap-4">
              <div className="flex-1">
                <textarea
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="input-field resize-none"
                  rows={2}
                  placeholder="Ask anything about your documents..."
                  required
                  disabled={loading}
                />
              </div>

              <div className="w-40">
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Sources (K)
                </label>
                <select
                  value={k}
                  onChange={(e) => setK(e.target.value)}
                  className="input-field"
                  disabled={loading}
                >
                  <option value={1}>1 source</option>
                  <option value={3}>3 sources</option>
                  <option value={5}>5 sources</option>
                  <option value={10}>10 sources</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={loading || !query.trim()}
                  className="btn-primary flex items-center justify-center h-12 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                >
                  {loading ? (
                    <>
                      <Loader className="animate-spin mr-2" size={18} />
                      Thinking...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2" size={18} />
                      Ask
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AskPage;