
'use client';

import React from 'react';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Legend } from 'recharts';
import { bodyData } from '@/lib/data';

const RadarPentagon = () => {
    return (
        <div className="w-full h-full bg-white/50 backdrop-blur-sm rounded-3xl border border-gray-100 shadow-sm p-4 flex flex-col items-center justify-center relative">
            <div className="absolute top-4 right-6 text-xs text-gray-400 tracking-widest uppercase">
                Biometric Radar
            </div>

            <div className="w-full h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                    <RadarChart cx="50%" cy="50%" outerRadius="75%" data={bodyData.radarData}>
                        <PolarGrid stroke="#e5e7eb" />
                        <PolarAngleAxis dataKey="subject" tick={{ fill: '#6b7280', fontSize: 12, fontWeight: 500 }} />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />

                        {/* Ghost Shape (Next Rank Requirements) */}
                        <Radar
                            name="Next Rank"
                            dataKey="Next"
                            stroke="#d1d5db"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            fill="transparent"
                            fillOpacity={0}
                        />

                        {/* User Stats */}
                        <Radar
                            name="Current Stats"
                            dataKey="User"
                            stroke="var(--chamber-body)"
                            strokeWidth={3}
                            fill="var(--chamber-body)"
                            fillOpacity={0.3}
                        />
                        <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                    </RadarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default RadarPentagon;
