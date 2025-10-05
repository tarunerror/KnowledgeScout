import React, { useState, useEffect } from 'react';
import { Upload, FileText, Download, Share2, Trash2 } from 'lucide-react';
import { apiService } from '../services/api';

const DocsPage = () => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [uploadForm, setUploadForm] = useState({
    file: null,
    title: '',
    description: '',
    is_public: false
  });

  useEffect(() => {
    fetchDocuments();
  }, []);

  const fetchDocuments = async () => {
    try {
      const response = await apiService.getDocuments();
      setDocuments(response.data);
    } catch (error) {
      console.error('Error fetching documents:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!uploadForm.file || !uploadForm.title) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', uploadForm.file);
      formData.append('title', uploadForm.title);
      formData.append('description', uploadForm.description);
      formData.append('is_public', uploadForm.is_public);

      await apiService.uploadDocument(formData);

      // Reset form and refresh documents
      setUploadForm({
        file: null,
        title: '',
        description: '',
        is_public: false
      });
      fetchDocuments();
    } catch (error) {
      console.error('Error uploading document:', error);
      alert('Failed to upload document');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteClick = (docId) => {
    setDeleteTarget(docId);
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    try {
      console.log('Deleting document:', deleteTarget);
      const response = await apiService.deleteDocument(deleteTarget);
      console.log('Delete response:', response);
      
      // Refresh the document list
      await fetchDocuments();
      
      // Close the dialog
      setShowDeleteConfirm(false);
      setDeleteTarget(null);
      
      // Show success message
      alert('Document deleted successfully');
    } catch (error) {
      console.error('Error deleting document:', error);
      console.error('Error details:', error.response?.data);
      alert(`Failed to delete document: ${error.response?.data?.detail || error.message}`);
      
      // Keep the dialog open on error so user can retry
    }
  };

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false);
    setDeleteTarget(null);
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto animate-fade-in">
      <div className="mb-8">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent mb-3">
          Document Management
        </h1>
        <p className="text-gray-600 text-lg">Upload and manage your documents for Q&A</p>
      </div>

      {/* Upload Form */}
      <div className="card mb-8 border-l-4 border-primary-500">
        <h2 className="text-xl font-bold mb-6 flex items-center text-gray-800">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center mr-3 shadow-lg shadow-primary-500/30">
            <Upload className="text-white" size={20} />
          </div>
          Upload Document
        </h2>
        <form onSubmit={handleFileUpload} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Title *
              </label>
              <input
                type="text"
                value={uploadForm.title}
                onChange={(e) => setUploadForm({...uploadForm, title: e.target.value})}
                className="input-field"
                placeholder="Enter document title"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                File *
              </label>
              <input
                type="file"
                onChange={(e) => setUploadForm({...uploadForm, file: e.target.files[0]})}
                className="input-field"
                accept=".txt,.pdf,.docx,.xlsx"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Description
            </label>
            <textarea
              value={uploadForm.description}
              onChange={(e) => setUploadForm({...uploadForm, description: e.target.value})}
              className="input-field"
              rows={3}
              placeholder="Optional description of the document"
            />
          </div>
          <div className="flex items-center bg-gray-50 p-4 rounded-xl">
            <input
              type="checkbox"
              id="is_public"
              checked={uploadForm.is_public}
              onChange={(e) => setUploadForm({...uploadForm, is_public: e.target.checked})}
              className="w-5 h-5 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
            />
            <label htmlFor="is_public" className="ml-3 text-sm font-medium text-gray-700">
              Make this document public
            </label>
          </div>
          <button
            type="submit"
            disabled={uploading || !uploadForm.file || !uploadForm.title}
            className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            {uploading ? 'Uploading...' : 'Upload Document'}
          </button>
        </form>
      </div>

      {/* Documents List */}
      <div className="card border-l-4 border-secondary-500">
        <h2 className="text-xl font-bold mb-6 flex items-center text-gray-800">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-secondary-500 to-secondary-600 flex items-center justify-center mr-3 shadow-lg shadow-secondary-500/30">
            <FileText className="text-white" size={20} />
          </div>
          Your Documents ({documents.length})
        </h2>
        {documents.length === 0 ? (
          <div className="text-center py-16 bg-gradient-to-br from-gray-50 to-gray-100/50 rounded-xl">
            <FileText size={64} className="mx-auto mb-4 text-gray-300" />
            <p className="text-gray-500 text-lg font-medium">No documents uploaded yet</p>
            <p className="text-gray-400 text-sm mt-2">Upload your first document to get started</p>
          </div>
        ) : (
          <div className="space-y-3">
            {documents.map((doc) => (
              <div key={doc.id} className="border-2 border-gray-200 rounded-xl p-5 hover:bg-gradient-to-r hover:from-primary-50/30 hover:to-transparent hover:border-primary-300 transition-all duration-300 hover:shadow-md group">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="font-bold text-gray-900 text-lg group-hover:text-primary-700 transition-colors">{doc.title}</h3>
                    {doc.description && (
                      <p className="text-sm text-gray-600 mt-2 line-clamp-2">{doc.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 mt-3 text-sm text-gray-500">
                      <span className="flex items-center bg-gray-100 px-3 py-1 rounded-lg">
                        <FileText size={14} className="mr-1.5" />
                        {doc.filename}
                      </span>
                      <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-lg font-medium">
                        {formatFileSize(doc.file_size)}
                      </span>
                      <span className="px-3 py-1 bg-purple-50 text-purple-700 rounded-lg font-medium">
                        {doc.mime_type}
                      </span>
                      <span className={`px-3 py-1 rounded-lg font-semibold ${
                        doc.is_public 
                          ? 'bg-gradient-to-r from-green-400 to-green-500 text-white shadow-sm' 
                          : 'bg-gray-200 text-gray-700'
                      }`}>
                        {doc.is_public ? 'Public' : 'Private'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    {doc.share_token && (
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(`${window.location.origin}/docs/${doc.id}?token=${doc.share_token}`);
                          alert('Share link copied to clipboard!');
                        }}
                        className="btn-secondary p-3"
                        title="Share document"
                      >
                        <Share2 size={18} />
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteClick(doc.id)}
                      className="text-red-600 hover:text-white hover:bg-red-600 p-3 rounded-xl transition-all duration-300 border-2 border-transparent hover:border-red-600"
                      title="Delete document"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in">
          <div className="bg-white rounded-2xl p-8 max-w-md mx-4 shadow-2xl animate-scale-in border border-gray-200">
            <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Trash2 className="text-red-600" size={32} />
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-3 text-center">
              Confirm Deletion
            </h3>
            <p className="text-gray-600 mb-8 text-center">
              Are you sure you want to delete this document? This action cannot be undone.
            </p>
            <div className="flex space-x-4">
              <button
                onClick={handleCancelDelete}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="flex-1 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-semibold py-2.5 px-5 rounded-xl shadow-lg shadow-red-500/30 hover:shadow-xl hover:shadow-red-500/40 transition-all duration-300 transform hover:-translate-y-0.5"
              >
                Delete Document
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DocsPage;