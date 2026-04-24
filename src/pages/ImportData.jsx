import React, { useState } from 'react';
import { collection, query, where, getDocs, addDoc, writeBatch, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { parseDeviceData } from '../utils/parseDeviceData';

const ImportData = () => {
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState([]);
    const [stats, setStats] = useState({ count: 0, errors: [] });
    const [uploading, setUploading] = useState(false);
    const [message, setMessage] = useState(null);

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            setFile(selectedFile);
            readFile(selectedFile);
        }
    };

    const readFile = (file) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const content = e.target.result;
            const result = parseDeviceData(content);
            setStats({ count: result.count, errors: result.errors });
            setPreview(result.records.slice(0, 50)); // Preview first 50
        };
        reader.readAsText(file);
    };

    const handleImport = async () => {
        if (!file || stats.count === 0) return;
        setUploading(true);
        setMessage({ type: 'info', text: 'Importing data...' });

        const reader = new FileReader();
        reader.onload = async (e) => {
            const content = e.target.result;
            const result = parseDeviceData(content);
            const records = result.records;

            const batchSize = 100;
            let inserted = 0;
            let failed = 0;

            for (let i = 0; i < records.length; i += batchSize) {
                const batch = records.slice(i, i + batchSize);
                const batchWrite = writeBatch(db);
                batch.forEach(r => {
                    const docRef = doc(collection(db, 'attendance_logs'));
                    batchWrite.set(docRef, {
                        device_user_id: r.device_user_id,
                        timestamp: r.timestamp,
                        punch_type: r.punch_type
                    });
                });
                try {
                    await batchWrite.commit();
                    inserted += batch.length;
                } catch (err) {
                    failed += batch.length;
                    console.error('Import batch error:', err);
                }
            }

            setUploading(false);
            setMessage({ type: 'success', text: `Import complete! Processed: ${inserted}, Failed: ${failed}` });
            setFile(null);
            setPreview([]);
        };
        reader.readAsText(file);
    };

    return (
        <div className="p-6 max-w-4xl mx-auto">
            <h1 className="text-2xl font-bold text-slate-800 mb-6">Import Device Data</h1>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
                <div className="mb-6">
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                        Upload Device Log File (.dat, .log, .txt)
                    </label>
                    <input
                        type="file"
                        accept=".dat,.log,.txt,.csv"
                        onChange={handleFileChange}
                        className="block w-full text-sm text-slate-500
                            file:mr-4 file:py-2 file:px-4
                            file:rounded-full file:border-0
                            file:text-sm file:font-semibold
                            file:bg-sky-50 file:text-sky-700
                            hover:file:bg-sky-100"
                    />
                    <p className="mt-2 text-sm text-slate-400">
                        Export the 'AttLog' file from your biometric device to a USB drive, then upload it here.
                    </p>
                </div>

                {message && (
                    <div className={`p-4 rounded-lg mb-6 ${message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-700'}`}>
                        {message.text}
                    </div>
                )}

                {file && (
                    <div>
                        <div className="flex justify-between items-center mb-4">
                            <div>
                                <h3 className="text-lg font-medium text-slate-800">Preview</h3>
                                <p className="text-sm text-slate-500">Found {stats.count} records</p>
                            </div>
                            <button
                                onClick={handleImport}
                                disabled={uploading || stats.count === 0}
                                className={`px-4 py-2 rounded-lg text-white font-medium transition-colors
                                    ${uploading || stats.count === 0
                                        ? 'bg-slate-300 cursor-not-allowed'
                                        : 'bg-sky-600 hover:bg-sky-700'}`}
                            >
                                {uploading ? 'Importing...' : 'Import Data'}
                            </button>
                        </div>

                        <div className="border rounded-lg overflow-hidden">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50">
                                    <tr>
                                        <th className="px-4 py-2 font-medium text-slate-600">User ID</th>
                                        <th className="px-4 py-2 font-medium text-slate-600">Time</th>
                                        <th className="px-4 py-2 font-medium text-slate-600">Type</th>
                                        <th className="px-4 py-2 font-medium text-slate-600 text-xs text-slate-400">Raw Data</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {preview.map((row, i) => (
                                        <tr key={i} className="hover:bg-slate-50">
                                            <td className="px-4 py-2 font-mono">{row.device_user_id}</td>
                                            <td className="px-4 py-2">{new Date(row.timestamp).toLocaleString()}</td>
                                            <td className="px-4 py-2">
                                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${row.punch_type === 'check_in' ? 'bg-sky-100 text-sky-800' :
                                                    row.punch_type === 'check_out' ? 'bg-amber-100 text-amber-800' :
                                                        row.punch_type === 'lunch_out' ? 'bg-orange-100 text-orange-800' :
                                                            'bg-blue-100 text-blue-800'
                                                    }`}>
                                                    {row.punch_type.replace('_', ' ')}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2 text-xs text-slate-400 truncate max-w-xs">{row.raw}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ImportData;
